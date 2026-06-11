document.addEventListener('DOMContentLoaded', () => {
    // DOM Elements
    const notebooksGrid = document.getElementById('notebooks-grid');
    const searchInput = document.getElementById('search-input');
    const filterButtons = document.querySelectorAll('.filter-btn');
    const statsText = document.getElementById('stats-text');
    
    const modal = document.getElementById('notebook-modal');
    const closeModalBtn = document.getElementById('close-modal');
    const modalBody = document.getElementById('modal-body');

    let allNotebooks = [];
    let activeFilter = 'all';
    let searchQuery = '';

    // Fetch and parse the research/index.md file
    async function loadResearchData() {
        try {
            const response = await fetch('research/index.md');
            if (!response.ok) {
                throw new Error(`Failed to load research index: ${response.statusText}`);
            }
            const markdownText = await response.text();
            const { notebooks, lastUpdated } = parseMarkdown(markdownText);
            allNotebooks = notebooks;

            // Render stats
            const totalSources = allNotebooks.reduce((sum, n) => sum + n.sources, 0);
            statsText.innerText = `${allNotebooks.length} Notebook${allNotebooks.length !== 1 ? 's' : ''} • ${totalSources} Source${totalSources !== 1 ? 's' : ''}`;
            
            renderNotebooks();
        } catch (error) {
            console.error('Error fetching research index:', error);
            renderErrorState(error.message);
        }
    }

    // Custom regex parser to extract structured data from index.md
    function parseMarkdown(mdText) {
        const notebooks = [];
        
        // Split sections by --- lines or by ## headers
        // Let's split using a simple divider pattern
        const sections = mdText.split(/\r?\n##\s+/);
        
        // Find last updated info in the preamble
        let lastUpdated = '';
        const updatedMatch = mdText.match(/Last updated:\s*([^\n]+)/i);
        if (updatedMatch) {
            lastUpdated = updatedMatch[1].trim();
        }

        // Loop through everything starting from the first ## section
        for (let i = 1; i < sections.length; i++) {
            const sec = sections[i].trim();
            if (!sec) continue;

            const lines = sec.split('\n');
            const title = lines[0].replace(/---+/g, '').trim(); // Remove trailing lines if any
            if (!title || title.toLowerCase() === 'research index') continue;

            const contentText = lines.slice(1).join('\n');

            // Regex matchers for metadata
            const idMatch = contentText.match(/\*\*ID:\*\*\s*`?([a-zA-Z0-9-]+)`?/i);
            const sourcesMatch = contentText.match(/\*\*Sources:\*\*\s*(\d+)/i);
            const reportMatch = contentText.match(/\*\*Report:\*\*\s*([^\n\r]+)/i);
            const urlMatch = contentText.match(/\*\*URL:\*\*\s*([^\n\r]+)/i);
            const keySourcesMatch = contentText.match(/\*\*Key sources:\*\*\s*([^\n\r]+)/i);
            const consensusMatch = contentText.match(/\*\*Consensus findings:\*\*\s*([^\n\r]+)/i);
            const conflictMatch = contentText.match(/\*\*Key conflict:\*\*\s*([^\n\r]+)/i);

            notebooks.push({
                title: title,
                id: idMatch ? idMatch[1].trim() : '',
                sources: sourcesMatch ? parseInt(sourcesMatch[1], 10) : 0,
                report: reportMatch ? reportMatch[1].trim() : 'None',
                url: urlMatch ? urlMatch[1].trim() : '#',
                keySources: keySourcesMatch ? keySourcesMatch[1].trim() : 'None',
                consensus: consensusMatch ? consensusMatch[1].trim() : 'None',
                conflict: conflictMatch ? conflictMatch[1].trim() : 'None'
            });
        }

        return { notebooks, lastUpdated };
    }

    // Render Notebook Cards
    function renderNotebooks() {
        notebooksGrid.innerHTML = '';
        
        // Filter notebooks
        const filtered = allNotebooks.filter(notebook => {
            const matchesSearch = 
                notebook.title.toLowerCase().includes(searchQuery) ||
                notebook.consensus.toLowerCase().includes(searchQuery) ||
                notebook.keySources.toLowerCase().includes(searchQuery) ||
                notebook.id.toLowerCase().includes(searchQuery);
                
            const matchesFilter = 
                activeFilter === 'all' || 
                (activeFilter === 'active' && notebook.sources > 0);
                
            return matchesSearch && matchesFilter;
        });

        if (filtered.length === 0) {
            renderEmptyState();
            return;
        }

        filtered.forEach((notebook, index) => {
            const card = document.createElement('div');
            card.className = 'notebook-card';
            card.style.animation = `fadeIn 0.4s ease-out ${index * 0.05}s both`;
            
            // Format card contents
            card.innerHTML = `
                <div class="card-header">
                    <h3 class="notebook-title">${notebook.title}</h3>
                    <span class="source-count-tag">${notebook.sources} Source${notebook.sources !== 1 ? 's' : ''}</span>
                </div>
                <div class="card-body">
                    <p class="findings-preview">${notebook.consensus}</p>
                    <div class="card-metadata">
                        <div class="card-metadata-item">
                            <i data-lucide="hash"></i>
                            <span>ID: ${notebook.id.substring(0, 8)}...</span>
                        </div>
                        <div class="card-metadata-item">
                            <i data-lucide="file-text"></i>
                            <span>Report: ${notebook.report}</span>
                        </div>
                    </div>
                </div>
                <div class="card-footer">
                    <span class="view-details-btn">
                        View Details <i data-lucide="arrow-right"></i>
                    </span>
                    ${notebook.url !== '#' ? `
                        <a href="${notebook.url}" target="_blank" rel="noopener noreferrer" class="external-link" title="Open in NotebookLM" onclick="event.stopPropagation();">
                            <i data-lucide="external-link"></i>
                        </a>
                    ` : ''}
                </div>
            `;
            
            // Open modal on click
            card.addEventListener('click', () => openNotebookModal(notebook));
            notebooksGrid.appendChild(card);
        });

        // Initialize icons inside newly rendered cards
        lucide.createIcons();
    }

    // Modal Display Logic
    function openNotebookModal(notebook) {
        modalBody.innerHTML = `
            <h2>${notebook.title}</h2>
            
            <div class="modal-section">
                <div class="modal-section-title">
                    <i data-lucide="info"></i>
                    <span>Notebook Metadata</span>
                </div>
                <div class="card-metadata" style="border: none; padding: 0; font-size: 0.9rem;">
                    <div class="card-metadata-item" style="margin-bottom: 0.4rem;">
                        <i data-lucide="hash"></i>
                        <strong>Notebook ID:</strong> <span>${notebook.id}</span>
                    </div>
                    <div class="card-metadata-item">
                        <i data-lucide="file-text"></i>
                        <strong>Report Status:</strong> <span>${notebook.report}</span>
                    </div>
                </div>
            </div>

            <div class="modal-section">
                <div class="modal-section-title">
                    <i data-lucide="award"></i>
                    <span>Consensus Findings</span>
                </div>
                <p class="modal-text accent-bg">${notebook.consensus}</p>
            </div>

            ${notebook.keySources !== 'None' ? `
                <div class="modal-section">
                    <div class="modal-section-title">
                        <i data-lucide="library"></i>
                        <span>Key Source Documents</span>
                    </div>
                    <div class="sources-list">
                        ${notebook.keySources.split(',').map(src => `<span class="source-badge">${src.trim()}</span>`).join('')}
                    </div>
                </div>
            ` : ''}

            ${notebook.conflict !== 'None' ? `
                <div class="modal-section">
                    <div class="modal-section-title">
                        <i data-lucide="alert-triangle"></i>
                        <span>Key Conflicts / Dissents</span>
                    </div>
                    <p class="modal-text error-bg">${notebook.conflict}</p>
                </div>
            ` : ''}

            <div class="modal-footer">
                <button class="btn-secondary" id="modal-close-action">Close</button>
                ${notebook.url !== '#' ? `
                    <a href="${notebook.url}" target="_blank" rel="noopener noreferrer" class="btn-primary">
                        Open in NotebookLM <i data-lucide="external-link"></i>
                    </a>
                ` : ''}
            </div>
        `;
        
        modal.classList.add('active');
        lucide.createIcons();

        // Bind close actions inside the modal
        document.getElementById('modal-close-action').addEventListener('click', closeNotebookModal);
    }

    function closeNotebookModal() {
        modal.classList.remove('active');
    }

    // Modal listeners
    closeModalBtn.addEventListener('click', closeNotebookModal);
    modal.addEventListener('click', (e) => {
        if (e.target === modal) closeNotebookModal();
    });

    // Render Empty State
    function renderEmptyState() {
        notebooksGrid.innerHTML = `
            <div class="empty-state">
                <i data-lucide="folder-search"></i>
                <h3>No notebooks found</h3>
                <p>Try refining your search query or changing filters.</p>
            </div>
        `;
        lucide.createIcons();
    }

    // Render Error State
    function renderErrorState(message) {
        notebooksGrid.innerHTML = `
            <div class="empty-state">
                <i data-lucide="alert-circle" style="color: #ef4444;"></i>
                <h3>Failed to load research portal</h3>
                <p class="modal-text error-bg" style="margin-top: 1rem; max-width: 500px;">${message}</p>
                <button class="btn-primary" style="margin-top: 1rem;" onclick="window.location.reload();">
                    <i data-lucide="refresh-cw"></i> Retry
                </button>
            </div>
        `;
        lucide.createIcons();
    }

    // Search input handler
    searchInput.addEventListener('input', (e) => {
        searchQuery = e.target.value.toLowerCase().trim();
        renderNotebooks();
    });

    // Filter controls handler
    filterButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            filterButtons.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            activeFilter = btn.dataset.filter;
            renderNotebooks();
        });
    });

    // Run Initial Load
    loadResearchData();
});

// Add keyframe animation globally via script to keep CSS clean
const styleSheet = document.createElement("style");
styleSheet.innerText = `
@keyframes fadeIn {
    from { opacity: 0; transform: translateY(10px); }
    to { opacity: 1; transform: translateY(0); }
}
`;
document.head.appendChild(styleSheet);
