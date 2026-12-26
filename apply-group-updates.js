const fs = require('fs');
const file = 'index.html';
let html = fs.readFileSync(file, 'utf8');

if (html.includes('RAMCO_GROUP_HOLD_DELETE_V1')) {
  console.log('Already patched.');
  process.exit(0);
}

// 1. Add hold-to-delete CSS before </style>
const holdCss = `
/* RAMCO_GROUP_HOLD_DELETE_V1 */
.hold-del-btn { position: relative; overflow: hidden; user-select: none; -webkit-user-select: none; touch-action: none; }
.hold-del-btn .hold-fill { position: absolute; inset: 0; width: 0%; background: #DC2626; z-index: 0; transition: width 0s linear; }
.hold-del-btn.holding .hold-fill { width: 100%; transition: width 1.2s linear; }
.hold-del-btn.holding { color: #ffffff !important; border-color: #DC2626 !important; }
.hold-del-btn > span, .hold-del-btn > i { position: relative; z-index: 1; }
`;
const styleEnd = html.indexOf('</style>');
if (styleEnd === -1) {
  console.error('Could not find </style>');
  process.exit(1);
}
html = html.slice(0, styleEnd) + holdCss + html.slice(styleEnd);

// 2. Add modal delete + hold-to-delete script before </body>
const patchScript = `
<script id="ramco-group-hold-delete">
(function() {
  let ramcoHoldTimer = null;

  window.startRamcoHoldDelete = function(e, btn, groupName, fromModal = false) {
    if (e) e.stopPropagation();
    window.cancelRamcoHoldDelete(btn);
    if (typeof currentRole !== 'undefined' && currentRole !== 'Admin') return;
    if (btn) btn.classList.add('holding');
    ramcoHoldTimer = setTimeout(async () => {
      if (btn) btn.classList.remove('holding');
      if (fromModal) {
        const nameInput = document.getElementById('gm-name');
        const targetName = (typeof editingGroupId === 'string' && editingGroupId) ? editingGroupId : (nameInput ? nameInput.value.trim() : '');
        if (targetName && typeof adminDelete === 'function') {
          await adminDelete('group', targetName, targetName);
          if (typeof closeModal === 'function') closeModal('group-modal');
        }
      } else if (groupName && typeof adminDelete === 'function') {
        await adminDelete('group', groupName, groupName);
      }
    }, 1200);
  };

  window.cancelRamcoHoldDelete = function(btn) {
    if (ramcoHoldTimer) { clearTimeout(ramcoHoldTimer); ramcoHoldTimer = null; }
    if (btn) btn.classList.remove('holding');
  };

  function ensureModalHoldDeleteButton() {
    const modal = document.getElementById('group-modal');
    if (!modal || document.getElementById('gm-hold-delete-btn')) return;
    const saveBtn = modal.querySelector('button[onclick*="saveGroup"]');
    if (!saveBtn || !saveBtn.parentElement) return;
    const btn = document.createElement('button');
    btn.id = 'gm-hold-delete-btn';
    btn.type = 'button';
    btn.className = 'hold-del-btn text-xs font-semibold text-red-700 border border-red-200 bg-red-50 rounded-lg px-3 py-2 flex items-center gap-1.5 mr-auto';
    btn.innerHTML = '<div class="hold-fill"></div><i class="fa-regular fa-trash-can"></i><span>Hold to Delete</span>';
    btn.onpointerdown = (e) => window.startRamcoHoldDelete(e, btn, null, true);
    btn.onpointerup = () => window.cancelRamcoHoldDelete(btn);
    btn.onpointerleave = () => window.cancelRamcoHoldDelete(btn);
    btn.onpointercancel = () => window.cancelRamcoHoldDelete(btn);
    btn.oncontextmenu = () => false;
    saveBtn.parentElement.prepend(btn);
  }

  function enhanceGroupCards() {
    const isAdmin = (typeof currentRole === 'undefined') ? true : (currentRole === 'Admin');
    const containers = ['dashboard-group-cards', 'groups-grid'];
    containers.forEach((cid) => {
      const wrap = document.getElementById(cid);
      if (!wrap) return;
      wrap.querySelectorAll('.group-card').forEach((card) => {
        if (card.dataset.ramcoEnhanced === '1') return;
        const clickAttr = card.getAttribute('onclick') || '';
        const match = clickAttr.match(/openDrawer\\('((?:\\\\'|[^'])*)'/);
        const groupName = match ? match[1].replace(/\\\\'/g, "'") : '';
        const badge = card.querySelector('.badge');
        const statusText = badge ? badge.textContent.trim() : '';

        card.onclick = function() {
          if (statusText === 'Planning' && typeof editGroup === 'function' && groupName) {
            editGroup(groupName);
          } else if (typeof openDrawer === 'function' && groupName) {
            openDrawer(groupName, 'group');
          }
        };

        if (isAdmin && groupName && badge && badge.parentElement && !card.querySelector('.ramco-card-actions')) {
          const actions = document.createElement('div');
          actions.className = 'ramco-card-actions flex items-center gap-1.5';
          badge.parentElement.replaceWith(actions);
          actions.appendChild(badge);

          const editBtn = document.createElement('button');
          editBtn.type = 'button';
          editBtn.title = 'Edit group';
          editBtn.className = 'w-7 h-7 rounded-lg border border-[#E3D8CC] bg-white hover:border-[#B86140] text-[#B86140] text-xs flex items-center justify-center';
          editBtn.innerHTML = '<i class="fa-regular fa-pen-to-square"></i>';
          editBtn.onclick = (e) => { e.stopPropagation(); if (typeof editGroup === 'function') editGroup(groupName); };

          const delBtn = document.createElement('button');
          delBtn.type = 'button';
          delBtn.title = 'Hold to delete group';
          delBtn.className = 'hold-del-btn w-7 h-7 rounded-lg border border-[#E3D8CC] bg-white hover:border-red-500 text-red-600 text-xs flex items-center justify-center';
          delBtn.innerHTML = '<div class="hold-fill"></div><i class="fa-regular fa-trash-can"></i>';
          delBtn.onclick = (e) => e.stopPropagation();
          delBtn.onpointerdown = (e) => window.startRamcoHoldDelete(e, delBtn, groupName, false);
          delBtn.onpointerup = () => window.cancelRamcoHoldDelete(delBtn);
          delBtn.onpointerleave = () => window.cancelRamcoHoldDelete(delBtn);
          delBtn.onpointercancel = () => window.cancelRamcoHoldDelete(delBtn);
          delBtn.oncontextmenu = () => false;

          actions.appendChild(editBtn);
          actions.appendChild(delBtn);
        }

        if (statusText === 'Planning' && !card.querySelector('.ramco-planning-banner')) {
          const banner = document.createElement('div');
          banner.className = 'ramco-planning-banner text-xs font-semibold text-[#B86140] bg-[#FAF2EC] border border-[#E6D3C4] rounded-lg px-3 py-1.5 flex items-center justify-between';
          banner.innerHTML = '<span>Draft in progress — click to continue editing</span><i class="fa-solid fa-arrow-right"></i>';
          card.appendChild(banner);
        }

        card.dataset.ramcoEnhanced = '1';
      });
    });
  }

  const origRenderAll = window.renderAll;
  if (typeof origRenderAll === 'function') {
    window.renderAll = function() {
      const res = origRenderAll.apply(this, arguments);
      ensureModalHoldDeleteButton();
      enhanceGroupCards();
      return res;
    };
  }

  document.addEventListener('DOMContentLoaded', () => {
    ensureModalHoldDeleteButton();
    enhanceGroupCards();
  });
})();
</script>
`;

const bodyEnd = html.lastIndexOf('</body>');
if (bodyEnd === -1) {
  console.error('Could not find </body>');
  process.exit(1);
}
html = html.slice(0, bodyEnd) + patchScript + html.slice(bodyEnd);

fs.writeFileSync(file, html, 'utf8');
console.log('Patched index.html with Admin Edit + Hold-to-Delete + Continue Planning.');