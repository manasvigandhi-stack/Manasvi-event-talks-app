// State Management
let releaseNotes = [];
let filteredNotes = [];
let selectedNote = null;
let activeCategory = 'All';
let searchQuery = '';
let activeTemplateType = 'default';

// DOM Elements
const btnRefresh = document.getElementById('btn-refresh');
const spinnerIcon = document.getElementById('spinner-icon');
const btnRefreshText = document.getElementById('btn-refresh-text');
const statusTime = document.getElementById('status-time');
const alertBanner = document.getElementById('alert-banner');
const alertMessage = document.getElementById('alert-message');

const countTotal = document.getElementById('count-total');
const countFeatures = document.getElementById('count-features');
const countAnnouncements = document.getElementById('count-announcements');
const countIssues = document.getElementById('count-issues');

const searchInput = document.getElementById('search-input');
const clearSearchBtn = document.getElementById('clear-search');
const filtersContainer = document.getElementById('filters-container');

const feedLoading = document.getElementById('feed-loading');
const feedEmpty = document.getElementById('feed-empty');
const feedList = document.getElementById('feed-list');

const composerPanel = document.getElementById('composer-panel');
const composerEmpty = document.getElementById('composer-empty');
const composerActive = document.getElementById('composer-active');
const btnCloseComposer = document.getElementById('btn-close-composer');

const compMetaDate = document.getElementById('comp-meta-date');
const compMetaBadge = document.getElementById('comp-meta-badge');
const compMetaTitle = document.getElementById('comp-meta-title');
const tweetTextarea = document.getElementById('tweet-textarea');
const charCountText = document.getElementById('char-count-text');
const charProgressCircle = document.getElementById('char-progress-circle');
const btnShareTweet = document.getElementById('btn-share-tweet');

// SVG Ring Configuration
const circleRadius = 9;
const circumference = 2 * Math.PI * circleRadius;
if (charProgressCircle) {
    charProgressCircle.style.strokeDasharray = `${circumference} ${circumference}`;
    charProgressCircle.style.strokeDashoffset = circumference;
}

// Templates configuration
const TWEET_TEMPLATES = {
    default: (note, cleanText, link) => {
        const prefix = `BigQuery Update (${note.date}): [${note.category}] `;
        const suffix = ` ${link}`;
        const maxDescLength = 280 - prefix.length - 23 - 1; // 23 for link, 1 for space
        
        let desc = cleanText;
        if (cleanText.length > maxDescLength) {
            desc = cleanText.substring(0, maxDescLength - 3) + '...';
        }
        return `${prefix}${desc}${suffix}`;
    },
    tech: (note, cleanText, link) => {
        const prefix = `🚀 New in BigQuery (${note.date}) - [${note.category}]: `;
        const suffix = `\nDetails: ${link} #BigQuery #GCP`;
        // link counts as 23. Let's count prefix length and hashtags
        const hashtags = "\nDetails:  #BigQuery #GCP"; // length is 24 excluding link
        const maxDescLength = 280 - prefix.length - 23 - hashtags.length;
        
        let desc = cleanText;
        if (cleanText.length > maxDescLength) {
            desc = cleanText.substring(0, maxDescLength - 3) + '...';
        }
        return `${prefix}${desc}${suffix}`;
    },
    summary: (note, cleanText, link) => {
        const prefix = `BigQuery ${note.category} (${note.date}): `;
        const suffix = ` ${link}`;
        const maxDescLength = 280 - prefix.length - 23 - 1;
        
        let desc = cleanText;
        if (cleanText.length > maxDescLength) {
            desc = cleanText.substring(0, maxDescLength - 3) + '...';
        }
        return `${prefix}${desc}${suffix}`;
    }
};

// Initialize Application
document.addEventListener('DOMContentLoaded', () => {
    fetchReleaseNotes();
    setupEventListeners();
    
    // Add FAB composer toggle if on mobile
    createMobileFAB();
});

// Setup Event Listeners
function setupEventListeners() {
    // Refresh button
    btnRefresh.addEventListener('click', () => fetchReleaseNotes(true));
    
    // Search input
    searchInput.addEventListener('input', (e) => {
        searchQuery = e.target.value.toLowerCase();
        clearSearchBtn.style.display = searchQuery ? 'flex' : 'none';
        filterAndRender();
    });
    
    // Clear search
    clearSearchBtn.addEventListener('click', () => {
        searchInput.value = '';
        searchQuery = '';
        clearSearchBtn.style.display = 'none';
        filterAndRender();
        searchInput.focus();
    });
    
    // Category Filter Pills
    filtersContainer.addEventListener('click', (e) => {
        const filterPill = e.target.closest('.filter-pill');
        if (!filterPill) return;
        
        // Remove active class from all pills
        document.querySelectorAll('.filter-pill').forEach(pill => {
            pill.classList.remove('active');
            pill.setAttribute('aria-checked', 'false');
        });
        
        // Add active class to clicked pill
        filterPill.classList.add('active');
        filterPill.setAttribute('aria-checked', 'true');
        
        activeCategory = filterPill.dataset.category;
        filterAndRender();
    });
    
    // Composer Textarea keyup/input
    tweetTextarea.addEventListener('input', () => {
        updateCharCounter();
    });
    
    // Template Swapping
    const templateButtons = document.querySelectorAll('.template-buttons button');
    templateButtons.forEach(btn => {
        btn.addEventListener('click', (e) => {
            templateButtons.forEach(b => b.classList.remove('active'));
            e.target.classList.add('active');
            activeTemplateType = e.target.dataset.template;
            
            if (selectedNote) {
                applyTemplate(selectedNote);
            }
        });
    });
    
    // Tweet Share Button
    btnShareTweet.addEventListener('click', () => {
        if (!selectedNote) return;
        const text = tweetTextarea.value.trim();
        if (!text) return;
        
        const shareUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`;
        window.open(shareUrl, '_blank', 'noopener,noreferrer');
    });
    
    // Collapse Composer Drawer Button (for mobile)
    btnCloseComposer.addEventListener('click', () => {
        composerPanel.classList.remove('open');
    });
}

// Fetch notes from Flask API
async function fetchReleaseNotes(forceRefresh = false) {
    toggleLoadingState(true);
    showAlert(false);
    
    const url = `/api/release-notes${forceRefresh ? '?refresh=true' : ''}`;
    
    try {
        const response = await fetch(url);
        const data = await response.json();
        
        if (data.status === 'error') {
            throw new Error(data.message);
        }
        
        if (data.status === 'warning') {
            showAlert(data.message, 'warning');
        }
        
        releaseNotes = data.updates || [];
        updateStatistics(releaseNotes);
        
        // Set last updated time
        const now = new Date();
        statusTime.textContent = `Last updated: ${now.toLocaleTimeString()}`;
        
        filterAndRender();
        
        // Reset selected note on refresh to avoid mismatched data
        deselectNote();
        
    } catch (error) {
        console.error('Error fetching release notes:', error);
        showAlert(`Error: ${error.message || 'Failed to connect to the server'}`, 'error');
        
        if (releaseNotes.length === 0) {
            feedEmpty.style.display = 'flex';
        }
    } finally {
        toggleLoadingState(false);
    }
}

// Update Statistics Dashboard
function updateStatistics(notes) {
    const total = notes.length;
    
    const features = notes.filter(n => n.category.toLowerCase() === 'feature').length;
    const announcements = notes.filter(n => n.category.toLowerCase() === 'announcement').length;
    
    // Issues can be classified as Issue, Deprecated, or Changed
    const issues = notes.filter(n => {
        const cat = n.category.toLowerCase();
        return cat === 'issue' || cat === 'deprecated' || cat === 'changed';
    }).length;
    
    countTotal.textContent = total;
    countFeatures.textContent = features;
    countAnnouncements.textContent = announcements;
    countIssues.textContent = issues;
}

// Toggle loading overlays & animations
function toggleLoadingState(isLoading) {
    if (isLoading) {
        spinnerIcon.classList.add('spinning');
        btnRefresh.disabled = true;
        btnRefreshText.textContent = 'Refreshing...';
        feedLoading.style.display = 'flex';
        feedList.style.opacity = '0.3';
    } else {
        spinnerIcon.classList.remove('spinning');
        btnRefresh.disabled = false;
        btnRefreshText.textContent = 'Refresh Feed';
        feedLoading.style.display = 'none';
        feedList.style.opacity = '1';
    }
}

// Render filtered notes to feed-list
function filterAndRender() {
    // Filter release notes by search query and category
    filteredNotes = releaseNotes.filter(note => {
        // Category Filter
        const matchesCategory = (activeCategory === 'All') || (note.category.toLowerCase() === activeCategory.toLowerCase());
        
        // Search Filter (checks title, category, date and html/text content)
        const matchesSearch = !searchQuery || 
                              note.date.toLowerCase().includes(searchQuery) ||
                              note.category.toLowerCase().includes(searchQuery) ||
                              note.content_text.toLowerCase().includes(searchQuery);
                              
        return matchesCategory && matchesSearch;
    });
    
    // Clear feed
    feedList.innerHTML = '';
    
    if (filteredNotes.length === 0) {
        feedEmpty.style.display = 'flex';
        return;
    }
    
    feedEmpty.style.display = 'none';
    
    // Render note cards
    filteredNotes.forEach(note => {
        const isSelected = selectedNote && selectedNote.id === note.id;
        const card = document.createElement('article');
        card.className = `note-card ${isSelected ? 'selected' : ''}`;
        card.id = `note-card-${note.id}`;
        card.setAttribute('role', 'button');
        card.setAttribute('aria-pressed', isSelected ? 'true' : 'false');
        card.tabIndex = 0;
        
        const badgeClass = getBadgeClass(note.category);
        
        card.innerHTML = `
            <div class="note-header">
                <div class="note-meta">
                    <span class="note-date">${note.date}</span>
                    <span class="badge ${badgeClass}">${note.category}</span>
                </div>
                <div class="card-select-indicator" aria-hidden="true">
                    <i class="fa-solid fa-check"></i>
                </div>
            </div>
            <div class="note-body">
                ${note.content_html}
            </div>
            <div class="note-actions">
                <a href="${note.link}" class="note-origin-link" target="_blank" rel="noopener noreferrer">
                    <i class="fa-solid fa-arrow-up-right-from-square"></i> Original release notes
                </a>
                <button class="card-tweet-btn" data-id="${note.id}">
                    <i class="fa-brands fa-x-twitter"></i> Tweet Update
                </button>
            </div>
        `;
        
        // Card click selection
        card.addEventListener('click', (e) => {
            // Prevent selection trigger if they clicked an anchor tag inside the body
            if (e.target.tagName.toLowerCase() === 'a') {
                return;
            }
            selectNote(note);
        });
        
        // Accessibility space/enter trigger
        card.addEventListener('keydown', (e) => {
            if (e.key === ' ' || e.key === 'Enter') {
                e.preventDefault();
                selectNote(note);
            }
        });
        
        // Card tweet button click (directly focus tweet composer)
        const tweetBtn = card.querySelector('.card-tweet-btn');
        tweetBtn.addEventListener('click', (e) => {
            e.stopPropagation(); // prevent card double click
            selectNote(note);
            // On mobile, scroll composer into view
            if (window.innerWidth <= 1024) {
                composerPanel.classList.add('open');
            }
            tweetTextarea.focus();
        });
        
        feedList.appendChild(card);
    });
}

// Select a specific release note
function selectNote(note) {
    selectedNote = note;
    
    // Update card selection border class
    document.querySelectorAll('.note-card').forEach(card => {
        card.classList.remove('selected');
        card.setAttribute('aria-pressed', 'false');
    });
    
    const selectedCard = document.getElementById(`note-card-${note.id}`);
    if (selectedCard) {
        selectedCard.classList.add('selected');
        selectedCard.setAttribute('aria-pressed', 'true');
    }
    
    // Open composer state
    composerEmpty.style.display = 'none';
    composerActive.style.display = 'flex';
    
    // Fill composer metadata
    compMetaDate.textContent = note.date;
    compMetaBadge.textContent = note.category;
    compMetaBadge.className = `badge ${getBadgeClass(note.category)}`;
    compMetaTitle.textContent = note.content_text;
    
    // Apply default/active template
    applyTemplate(note);
    
    // On mobile, show floating action button behavior or open drawer
    if (window.innerWidth <= 1024) {
        composerPanel.classList.add('open');
    }
}

// Deselect selected note
function deselectNote() {
    selectedNote = null;
    composerActive.style.display = 'none';
    composerEmpty.style.display = 'flex';
    document.querySelectorAll('.note-card').forEach(c => c.classList.remove('selected'));
}

// Get proper CSS badge class for a category
function getBadgeClass(category) {
    const cat = category.toLowerCase();
    switch (cat) {
        case 'feature': return 'badge-feature';
        case 'announcement': return 'badge-announcement';
        case 'issue': return 'badge-issue';
        case 'deprecated': return 'badge-deprecated';
        case 'changed': return 'badge-changed';
        default: return 'badge-general';
    }
}

// Apply selected template format to composer textarea
function applyTemplate(note) {
    const cleanText = note.content_text;
    // Strip HTML entities or formatting elements if any, BeautifulSoup already handles standard, but let's double check.
    const link = note.link;
    
    const draftText = TWEET_TEMPLATES[activeTemplateType](note, cleanText, link);
    tweetTextarea.value = draftText;
    updateCharCounter();
}

// Twitter character counting rules:
// - Standard characters count as 1.
// - Any URL counts as 23 characters regardless of length.
function calculateTwitterLength(text) {
    // Regex for URLs
    const urlRegex = /https?:\/\/[^\s]+/g;
    const urls = text.match(urlRegex) || [];
    
    // Calculate length replacing links with a 23-char placeholder
    let lengthWithoutUrls = text.replace(urlRegex, '').length;
    return lengthWithoutUrls + (urls.length * 23);
}

// Update character counter and SVG progress ring
function updateCharCounter() {
    const text = tweetTextarea.value;
    const length = calculateTwitterLength(text);
    
    charCountText.textContent = `${length} / 280`;
    
    // Update progress ring offset
    const percentage = Math.min(length / 280, 1);
    const strokeOffset = circumference - (percentage * circumference);
    charProgressCircle.style.strokeDashoffset = strokeOffset;
    
    // Update colors and warnings
    if (length > 280) {
        charCountText.className = 'char-counter error';
        charProgressCircle.style.stroke = 'var(--color-issue)';
        btnShareTweet.disabled = true;
        btnShareTweet.style.opacity = '0.5';
        btnShareTweet.style.cursor = 'not-allowed';
    } else if (length > 250) {
        charCountText.className = 'char-counter warning';
        charProgressCircle.style.stroke = 'var(--color-changed)';
        btnShareTweet.disabled = false;
        btnShareTweet.style.opacity = '1';
        btnShareTweet.style.cursor = 'pointer';
    } else {
        charCountText.className = 'char-counter';
        charProgressCircle.style.stroke = 'var(--color-accent)';
        btnShareTweet.disabled = false;
        btnShareTweet.style.opacity = '1';
        btnShareTweet.style.cursor = 'pointer';
    }
}

// Banner alert message
function showAlert(message, type = 'error') {
    if (!message) {
        alertBanner.style.display = 'none';
        return;
    }
    
    alertBanner.style.display = 'flex';
    alertMessage.textContent = message;
    
    if (type === 'warning') {
        alertBanner.style.backgroundColor = 'rgba(234, 179, 8, 0.15)';
        alertBanner.style.borderColor = 'rgba(234, 179, 8, 0.3)';
        alertMessage.style.color = '#fef08a';
    } else {
        alertBanner.style.backgroundColor = 'rgba(239, 68, 68, 0.15)';
        alertBanner.style.borderColor = 'rgba(239, 68, 68, 0.3)';
        alertMessage.style.color = '#fca5a5';
    }
}

// Create mobile FAB to open composer drawer
function createMobileFAB() {
    const fab = document.createElement('button');
    fab.className = 'fab-composer';
    fab.innerHTML = '<i class="fa-solid fa-feather-pointed"></i>';
    fab.title = 'Open Composer';
    
    fab.addEventListener('click', () => {
        composerPanel.classList.toggle('open');
    });
    
    document.body.appendChild(fab);
}
