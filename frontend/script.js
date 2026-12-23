const API_BASE = '/api';

const CATEGORY_IMAGES = {
  'Web Development':
    'https://images.unsplash.com/photo-1555066931-4365d14bab8c?auto=format&fit=crop&w=300&q=75',
  'UI/UX Design':
    'https://images.unsplash.com/photo-1561070791-2526d30994b5?auto=format&fit=crop&w=300&q=75',
  'Mobile App':
    'https://images.unsplash.com/photo-1512941937669-90a1b58e7e9c?auto=format&fit=crop&w=300&q=75',
  'Content & Video':
    'https://images.unsplash.com/photo-1574717024653-61fd311b4a6d?auto=format&fit=crop&w=300&q=75'
};

const FALLBACK_SVG_DATA_URI =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96">' +
      '<rect width="96" height="96" rx="14" fill="#111827"/>' +
      '<rect x="14" y="22" width="68" height="52" rx="8" fill="#1e293b" stroke="#6366f1" stroke-width="2"/>' +
      '<circle cx="34" cy="40" r="7" fill="#22d3ee"/>' +
      '<path d="M22 62 L38 48 L52 58 L64 46 L74 62 Z" fill="#6366f1"/>' +
    '</svg>'
  );

let projectsCache = [];

const projectForm = document.getElementById('project-form');
const formTitle = document.getElementById('form-title');
const submitBtn = document.getElementById('submit-btn');
const cancelEditBtn = document.getElementById('cancel-edit-btn');
const projectIdInput = document.getElementById('project_id');
const clientSelect = document.getElementById('client_id');
const categorySelect = document.getElementById('category_id');
const filterCategory = document.getElementById('filter-category');
const filterStatus = document.getElementById('filter-status');
const projectsTbody = document.getElementById('projects-tbody');
const toastEl = document.getElementById('status-toast');

function showToast(message, type = 'success') {
  toastEl.textContent = message;
  toastEl.className = `toast show ${type}`;
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => {
    toastEl.className = 'toast';
  }, 3000);
}

function formatCurrency(val) {
  const num = Number(val) || 0;
  return `$${num.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}`;
}

function getStatusBadgeClass(status) {
  if (status === 'Completed') return 'status-completed';
  if (status === 'Pending') return 'status-pending';
  return 'status-in-progress';
}

function getCategoryThumbnail(categoryName) {
  return CATEGORY_IMAGES[categoryName] || FALLBACK_SVG_DATA_URI;
}

async function loadDropdowns() {
  try {
    const [clientsRes, categoriesRes] = await Promise.all([
      fetch(`${API_BASE}/clients`),
      fetch(`${API_BASE}/categories`)
    ]);

    const clients = await clientsRes.json();
    const categories = await categoriesRes.json();

    clientSelect.innerHTML =
      '<option value="">Select client...</option>' +
      clients
        .map(
          (c) =>
            `<option value="${c.client_id}">${escapeHtml(c.client_name)} (${escapeHtml(c.company_name)})</option>`
        )
        .join('');

    categorySelect.innerHTML =
      '<option value="">Select category...</option>' +
      categories
        .map((cat) => `<option value="${cat.category_id}">${escapeHtml(cat.category_name)}</option>`)
        .join('');

    filterCategory.innerHTML =
      '<option value="all">All Categories</option>' +
      categories
        .map((cat) => `<option value="${cat.category_id}">${escapeHtml(cat.category_name)}</option>`)
        .join('');
  } catch (err) {
    console.error('Failed to load dropdowns:', err);
    showToast('Could not load clients or categories.', 'error');
  }
}

async function loadSummary() {
  try {
    const res = await fetch(`${API_BASE}/summary`);
    const stats = await res.json();

    document.getElementById('stat-total-projects').textContent = stats.total_projects;
    document.getElementById('stat-total-earnings').textContent = formatCurrency(stats.total_earnings);
    document.getElementById('stat-pending-balance').textContent = formatCurrency(stats.pending_balance);
    document.getElementById('stat-completed-projects').textContent = stats.completed_projects;
  } catch (err) {
    console.error('Failed to load summary:', err);
  }
}

async function loadProjects() {
  try {
    const params = new URLSearchParams();
    if (filterCategory.value !== 'all') params.set('category_id', filterCategory.value);
    if (filterStatus.value !== 'all') params.set('status', filterStatus.value);

    const queryString = params.toString() ? `?${params.toString()}` : '';
    const res = await fetch(`${API_BASE}/projects${queryString}`);
    if (!res.ok) throw new Error('Failed to fetch projects');

    projectsCache = await res.json();
    renderProjectsTable(projectsCache);
  } catch (err) {
    console.error('Error loading projects:', err);
    projectsTbody.innerHTML =
      '<tr><td colspan="7" class="empty-cell">Error loading records from MySQL.</td></tr>';
  }
}

function renderProjectsTable(rows) {
  if (!rows.length) {
    projectsTbody.innerHTML =
      '<tr><td colspan="7" class="empty-cell">No projects match the selected filter.</td></tr>';
    return;
  }

  projectsTbody.innerHTML = rows
    .map((p) => {
      const totalAmt = Number(p.total_amount) || 0;
      const paidAmt = Number(p.amount_paid) || 0;
      const balance = Math.max(0, totalAmt - paidAmt);
      const badgeClass = getStatusBadgeClass(p.status);
      const thumbUrl = getCategoryThumbnail(p.category_name);

      return `
        <tr>
          <td>
            <div class="project-cell">
              <div class="thumb-wrap">
                <img
                  src="${thumbUrl}"
                  alt="${escapeHtml(p.category_name || 'Project')} cover"
                  class="thumb-img"
                  onerror="this.onerror=null;this.src='${FALLBACK_SVG_DATA_URI}';"
                />
              </div>
              <div>
                <div class="project-title">${escapeHtml(p.project_title)}</div>
                <div class="project-cat">${escapeHtml(p.category_name || 'General')}</div>
              </div>
            </div>
          </td>
          <td>
            <div>${escapeHtml(p.client_name || 'Unknown')}</div>
            <div class="sub-meta">${escapeHtml(p.company_name || '')}</div>
          </td>
          <td>${escapeHtml(p.deadline)}</td>
          <td>
            <div>${Number(p.completed_deliverables)} / ${Number(p.total_deliverables)} done</div>
            <div class="sub-meta">Milestones</div>
          </td>
          <td>
            <div>${formatCurrency(totalAmt)}</div>
            <div class="sub-meta">Due: ${formatCurrency(balance)}</div>
          </td>
          <td>
            <span class="status-badge ${badgeClass}">
              <span class="status-dot"></span>
              ${escapeHtml(p.status)}
            </span>
          </td>
          <td>
            <div class="action-group">
              <button type="button" class="btn btn-ghost" onclick="startEditProject(${p.project_id})">
                Edit
              </button>
              <button type="button" class="btn btn-danger" onclick="deleteProject(${p.project_id})">
                Delete
              </button>
            </div>
          </td>
        </tr>
      `;
    })
    .join('');
}

function startEditProject(id) {
  const project = projectsCache.find((item) => item.project_id === id);
  if (!project) return;

  projectIdInput.value = project.project_id;
  document.getElementById('project_title').value = project.project_title;
  clientSelect.value = project.client_id;
  categorySelect.value = project.category_id;
  document.getElementById('deadline').value = project.deadline;
  document.getElementById('status').value = project.status;
  document.getElementById('total_amount').value = project.total_amount;
  document.getElementById('amount_paid').value = project.amount_paid;

  formTitle.textContent = `Edit Project #${project.project_id}`;
  submitBtn.textContent = 'Update Project';
  cancelEditBtn.classList.remove('hidden');
  document.getElementById('project_title').focus();
}

function resetForm() {
  projectForm.reset();
  projectIdInput.value = '';
  formTitle.textContent = 'Add New Project';
  submitBtn.textContent = 'Save Project';
  cancelEditBtn.classList.add('hidden');
}

async function deleteProject(id) {
  try {
    const res = await fetch(`${API_BASE}/projects/${id}`, { method: 'DELETE' });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Delete failed');

    if (Number(projectIdInput.value) === id) {
      resetForm();
    }
    showToast('Project deleted from MySQL.');
    await Promise.all([loadProjects(), loadSummary()]);
  } catch (err) {
    console.error('Delete error:', err);
    showToast(err.message || 'Failed to delete project.', 'error');
  }
}

projectForm.addEventListener('submit', async (e) => {
  e.preventDefault();

  const payload = {
    client_id: Number(clientSelect.value),
    category_id: Number(categorySelect.value),
    project_title: document.getElementById('project_title').value.trim(),
    deadline: document.getElementById('deadline').value,
    total_amount: Number(document.getElementById('total_amount').value),
    amount_paid: Number(document.getElementById('amount_paid').value) || 0,
    status: document.getElementById('status').value
  };

  if (!payload.project_title || !payload.client_id || !payload.category_id || !payload.deadline) {
    showToast('Please fill out all required fields.', 'error');
    return;
  }

  const editingId = projectIdInput.value;
  const url = editingId ? `${API_BASE}/projects/${editingId}` : `${API_BASE}/projects`;
  const method = editingId ? 'PUT' : 'POST';

  try {
    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Save failed');

    resetForm();
    showToast(editingId ? 'Project updated in MySQL.' : 'New project saved to MySQL.');
    await Promise.all([loadProjects(), loadSummary()]);
  } catch (err) {
    console.error('Save error:', err);
    showToast(err.message || 'Could not save project.', 'error');
  }
});

cancelEditBtn.addEventListener('click', resetForm);
filterCategory.addEventListener('change', loadProjects);
filterStatus.addEventListener('change', loadProjects);

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

(async function initApp() {
  await loadDropdowns();
  await Promise.all([loadProjects(), loadSummary()]);
})();