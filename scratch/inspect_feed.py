import feedparser
from bs4 import BeautifulSoup

url = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"
feed = feedparser.parse(url)

def parse_entry_content(entry_title, entry_link, entry_content):
    soup = BeautifulSoup(entry_content, 'html.parser')
    updates = []
    
    current_category = None
    current_elements = []
    
    for child in soup.children:
        if child.name is None:
            continue
            
        if child.name == 'h3':
            if current_category and current_elements:
                content_html = "".join(str(el) for el in current_elements)
                content_text = " ".join(el.get_text().strip() for el in current_elements).strip()
                updates.append({
                    'date': entry_title,
                    'category': current_category,
                    'content_html': content_html,
                    'content_text': content_text,
                    'link': entry_link
                })
            current_category = child.get_text().strip()
            current_elements = []
        else:
            if current_category:
                current_elements.append(child)
            else:
                # If content comes before any h3
                current_category = "General"
                current_elements.append(child)
                
    if current_category and current_elements:
        content_html = "".join(str(el) for el in current_elements)
        content_text = " ".join(el.get_text().strip() for el in current_elements).strip()
        updates.append({
            'date': entry_title,
            'category': current_category,
            'content_html': content_html,
            'content_text': content_text,
            'link': entry_link
        })
        
    return updates

# Print parsed updates for the first 3 entries
for i in range(min(3, len(feed.entries))):
    entry = feed.entries[i]
    content_val = entry.content[0].value if 'content' in entry else entry.get('summary', '')
    parsed = parse_entry_content(entry.title, entry.link, content_val)
    print(f"\n=== ENTRY {i+1}: {entry.title} ===")
    print(f"Parsed {len(parsed)} updates:")
    for item in parsed:
        print(f"  [{item['category']}] -> Text Length: {len(item['content_text'])}")
        print(f"  Preview: {item['content_text'][:150]}...")
