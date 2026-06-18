import os
import re
import requests
import feedparser
from flask import Flask, jsonify, render_template, request
from bs4 import BeautifulSoup

app = Flask(__name__)

FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"

# In-memory cache to prevent hitting Google's servers on every reload (except when explicitly refreshed)
cache = {
    "data": None,
    "last_fetched": None
}

def clean_text(text):
    # Standardize whitespace and remove excessive newlines/spaces
    text = re.sub(r'\s+', ' ', text)
    return text.strip()

def add_target_blank_to_links(html_content):
    """
    Ensures all links in the HTML release notes open in a new tab.
    """
    if not html_content:
        return ""
    soup = BeautifulSoup(html_content, 'html.parser')
    for a in soup.find_all('a'):
        a['target'] = '_blank'
        a['rel'] = 'noopener noreferrer'
    return str(soup)

def parse_release_notes(feed_content):
    """
    Parses the Atom feed and splits entries based on h3 headers, 
    so each individual release note can be viewed and shared independently.
    """
    feed = feedparser.parse(feed_content)
    all_updates = []
    
    # Track unique ID for each update item for front-end selection
    item_id = 0
    
    for entry in feed.entries:
        date_str = entry.title  # Usually the date, e.g., "June 17, 2026"
        entry_link = entry.link
        
        # Get the HTML content
        content_val = ""
        if 'content' in entry and len(entry.content) > 0:
            content_val = entry.content[0].value
        else:
            content_val = entry.get('summary', entry.get('description', ''))
            
        if not content_val:
            continue
            
        soup = BeautifulSoup(content_val, 'html.parser')
        
        # Parse based on h3 headers (which define categories like Feature, Announcement, Changed, etc.)
        current_category = None
        current_elements = []
        
        # We look at direct children of the soup wrapper
        for child in soup.children:
            if child.name is None:
                continue
                
            if child.name == 'h3':
                # Save the accumulated elements of the previous header
                if current_category and current_elements:
                    content_html = "".join(str(el) for el in current_elements)
                    content_text = " ".join(el.get_text() for el in current_elements)
                    
                    all_updates.append({
                        'id': item_id,
                        'date': date_str,
                        'category': current_category,
                        'content_html': add_target_blank_to_links(content_html),
                        'content_text': clean_text(content_text),
                        'link': entry_link
                    })
                    item_id += 1
                
                current_category = child.get_text().strip()
                current_elements = []
            else:
                if current_category:
                    current_elements.append(child)
                else:
                    # Content before any h3, default category is 'General'
                    current_category = "General"
                    current_elements.append(child)
                    
        # Add the final one for the entry
        if current_category and current_elements:
            content_html = "".join(str(el) for el in current_elements)
            content_text = " ".join(el.get_text() for el in current_elements)
            
            all_updates.append({
                'id': item_id,
                'date': date_str,
                'category': current_category,
                'content_html': add_target_blank_to_links(content_html),
                'content_text': clean_text(content_text),
                'link': entry_link
            })
            item_id += 1
            
    return all_updates

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/release-notes')
def get_release_notes():
    force_refresh = request.args.get('refresh', 'false').lower() == 'true'
    
    if force_refresh or cache["data"] is None:
        try:
            # Set a timeout and User-Agent to avoid issues
            headers = {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
            }
            response = requests.get(FEED_URL, headers=headers, timeout=10)
            response.raise_for_status()
            
            # Parse the content
            parsed_data = parse_release_notes(response.content)
            
            # Update cache
            cache["data"] = parsed_data
            
        except Exception as e:
            # If fetch fails, return cache if available, else error
            if cache["data"] is not None:
                return jsonify({
                    "status": "warning",
                    "message": f"Failed to refresh feed: {str(e)}. Showing cached data.",
                    "updates": cache["data"]
                })
            return jsonify({
                "status": "error",
                "message": f"Failed to fetch release notes: {str(e)}",
                "updates": []
            }), 500
            
    return jsonify({
        "status": "success",
        "updates": cache["data"]
    })

if __name__ == '__main__':
    # Default to port 5000, debug mode enabled
    app.run(host='127.0.0.1', port=5000, debug=True)
