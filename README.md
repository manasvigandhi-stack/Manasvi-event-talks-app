# BigQuery Release Pulse Dashboard

An interactive, modern web application built with Python Flask and vanilla HTML, CSS, and JavaScript. This tool fetches the Google Cloud BigQuery release notes Atom feed, structures individual items dynamically, and offers a sleek interface to view, filter, search, and tweet about specific updates.

---

## 🚀 Key Features

*   **Intelligent Feed Parser**: Fetches and parses the live Atom feed from Google Cloud. The backend splits daily entries by `<h3>` headings (Features, Announcements, Issues, Deprecated, etc.) so that individual updates can be handled separately.
*   **Search & Filters**: Snappy real-time client-side search along with category filters (Features, Announcements, Issues, Deprecated, Changed) allows you to find specific updates instantly.
*   **Live Statistics**: An overview bar showing total release note entries and specific category counts.
*   **Twitter / X Composer**:
    *   Slides open a side drawer when an update card is selected.
    *   Preloaded templates (Standard, Developer, Short) to automatically draft tweets.
    *   **Twitter character calculation rule**: Calculates character limits with precision by treating any URL as exactly 23 characters (conforming to Twitter's `t.co` link shortener standard).
    *   Interactive SVG progress ring showing remaining characters out of 280.
*   **Polished Dark UI**: Built with modern typography (Outfit & Plus Jakarta Sans), smooth transitions, glassmorphic styling, and glowing color-coded category badges.

---

## 📂 Project Structure

```
├── app.py                  # Flask server and feed parser
├── requirements.txt        # Python package dependencies
├── .gitignore              # Git ignore configuration
├── templates/
│   └── index.html          # Dashboard page template
└── static/
    ├── css/
    │   └── style.css       # Custom vanilla stylesheet
    └── js/
        └── main.js         # AJAX, filter/search state, & composer logic
```

---

## ⚙️ Local Setup and Installation

### Prerequisites
*   Python 3.10 or newer

### Installation Steps

1.  **Clone the repository**:
    ```bash
    git clone https://github.com/manasvigandhi-stack/Manasvi-event-talks-app.git
    cd Manasvi-event-talks-app
    ```

2.  **Create and activate a virtual environment**:
    *   **Windows**:
        ```powershell
        python -m venv .venv
        .\.venv\Scripts\activate
        ```
    *   **macOS / Linux**:
        ```bash
        python3 -m venv .venv
        source .venv/bin/activate
        ```

3.  **Install dependencies**:
    ```bash
    pip install -r requirements.txt
    ```

4.  **Run the application**:
    ```bash
    python app.py
    ```

5.  **Access the Dashboard**:
    Open your browser and navigate to **[http://127.0.0.1:5000](http://127.0.0.1:5000)**.
