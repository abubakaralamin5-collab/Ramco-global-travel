const fs = require('fs');
const file = 'index.html';
let html = fs.readFileSync(file, 'utf8');

const replacementScript = `
<script id="ramco-edit-group-script">
(function() {
  let activeGroupObj = null;
  let originalGroupName = '';

  function getGroupsList() {
    if (typeof state !== 'undefined' && Array.isArray(state.groups)) return state.groups;
    return [];
  }

  function findGroupByNameOrId(key) {
    const list = getGroupsList();
    return list.find(g =>
      String(g.name || g.group_name || g.title || '') === String(key) ||
      String(g.id || '') === String(key) ||
      String(g.code || g.trip_code || '') === String(key)
    ) || null;
  }

  function extractGroupKeyFromCard(card) {
    if (card.dataset.ramcoGroupKey) return card.dataset.ramcoGroupKey;
    const onclickAttr = card.getAttribute('onclick') || '';
    const m = onclickAttr.match(/openDrawer\\('((?:\\\\'|[^'])*)'/);
    if (m && m[1]) return m[1].replace(/\\\\'/g, "'");
    const editBtn = card.querySelector('[data-group-key]');
    if (editBtn && editBtn.dataset.groupKey) return editBtn.dataset.groupKey;
    return '';
  }

  function ensureCardNameVisible(card, groupObj, fallbackKey) {
    const name = (groupObj && (groupObj.name || groupObj.group_name || groupObj.title)) || fallbackKey || 'Untitled Group';
    const idOrCode = (groupObj && (groupObj.code || groupObj.trip_code || groupObj.id)) || '';
    let titleWrap = card.querySelector('.ramco-card-title-wrap');

    if (!titleWrap) {
      const badge = card.querySelector('.badge');
      const headerRow = badge ? badge.parentElement : card.firstElementChild;
      if (headerRow) {
        titleWrap = document.createElement('div');
        titleWrap.className = 'ramco-card-title-wrap';
        titleWrap.style.cssText = 'display:flex;flex-direction:column;gap:2px;min-width:0;flex:1;';
        const nameEl = document.createElement('div');
        nameEl.className = 'ramco-group-name';
        nameEl.style.cssText = 'font-weight:700;font-size:15px;color:#1f1612;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;';
        const idEl = document.createElement('div');
        idEl.className = 'ramco-group-id';
        idEl.style.cssText = 'font-size:11px;color:#8C7A6B;font-family:monospace;';
        titleWrap.appendChild(nameEl);
        titleWrap.appendChild(idEl);
        headerRow.prepend(titleWrap);
      }
    }

    if (titleWrap) {
      const nameEl = titleWrap.querySelector('.ramco-group-name');
      const idEl = titleWrap.querySelector('.ramco-group-id');
      if (nameEl) nameEl.textContent = name;
      if (idEl) idEl.textContent = idOrCode ? ('ID: ' + idOrCode) : '';
    }
  }

  function removeAnyTypeFieldInModal() {
    const modal = document.getElementById('ramco-edit-group-modal');
    if (!modal) return;
    modal.querySelectorAll('label, select, input').forEach(el => {
      const txt = (el.textContent || '').trim().toLowerCase();
      const id = (el.id || '').toLowerCase();
      if (txt === 'type' || txt === 'group type' || id.includes('type')) {
        const box = el.closest('div');
        if (box && box.parentElement && box.parentElement !== modal) box.remove();
      }
    });
  }

  window.closeRamcoEditModal = function() {
    const m = document.getElementById('ramco-edit-group-modal');
    if (m) m.style.display = 'none';
    activeGroupObj = null;
    originalGroupName = '';
  };

  window.openRamcoEditGroup = function(groupKey) {
    removeAnyTypeFieldInModal();
    const g = findGroupByNameOrId(groupKey);
    activeGroupObj = g;
    const realName = (g && (g.name || g.group_name || g.title)) || groupKey || '';
    const realId = (g && (g.id || g.code || g.trip_code)) || '';
    originalGroupName = realName;

    document.getElementById('reg-title').textContent = (g && g.status === 'Planning')
      ? 'Continue Planning: ' + realName
      : 'Edit Group: ' + realName;
    document.getElementById('reg-name').value = realName;
    document.getElementById('reg-code').value = realId;
    document.getElementById('reg-status').value = (g && g.status) || 'Planning';
    document.getElementById('reg-capacity').value = (g && (g.capacity ?? g.max_seats)) || 20;
    document.getElementById('reg-start').value = (g && (g.startDate || g.start_date || g.departure_date)) || '';
    document.getElementById('reg-end').value = (g && (g.endDate || g.end_date || g.return_date)) || '';
    document.getElementById('reg-eco').value = (g && (g.economyPrice ?? g.economy_price ?? g.eco)) || 0;
    document.getElementById('reg-std').value = (g && (g.standardPrice ?? g.standard_price ?? g.std)) || 0;

    const m = document.getElementById('ramco-edit-group-modal');
    if (m) m.style.display = 'flex';
  };

  window.saveRamcoEditedGroup = async function() {
    const nextName = document.getElementById('reg-name').value.trim() || originalGroupName;
    const nextStatus = document.getElementById('reg-status').value;
    const nextCap = Number(document.getElementById('reg-capacity').value) || 20;
    const nextStart = document.getElementById('reg-start').value;
    const nextEnd = document.getElementById('reg-end').value;
    const nextEco = Number(document.getElementById('reg-eco').value) || 0;
    const nextStd = Number(document.getElementById('reg-std').value) || 0;

    if (activeGroupObj) {
      activeGroupObj.name = nextName;
      activeGroupObj.status = nextStatus;
      activeGroupObj.capacity = nextCap;
      activeGroupObj.startDate = nextStart;
      activeGroupObj.endDate = nextEnd;
      activeGroupObj.economyPrice = nextEco;
      activeGroupObj.standardPrice = nextStd;
    }

    if (typeof supabaseClient !== 'undefined' && activeGroupObj && (activeGroupObj.dbId || activeGroupObj.id)) {
      const key = activeGroupObj.dbId || activeGroupObj.id;
      const payload = {
        name: nextName,
        status: nextStatus,
        capacity: nextCap,
        start_date: nextStart || null,
        end_date: nextEnd || null,
        economy_price: nextEco,
        standard_price: nextStd
      };
      const { error } = await supabaseClient.from('groups').update(payload).eq('id', key);
      if (error && typeof reportDbError === 'function') reportDbError('update group', error);
    }

    window.closeRamcoEditModal();
    if (typeof renderAll === 'function') renderAll();
    setTimeout(bindEditButtons, 120);
  };

  function bindEditButtons() {
    removeAnyTypeFieldInModal();
    const list = getGroupsList();

    document.querySelectorAll('.group-card').forEach((card, idx) => {
      const badge = card.querySelector('.badge');
      const statusText = badge ? badge.textContent.trim() : '';
      const actions = card.querySelector('.ramco-card-actions');
      let key = extractGroupKeyFromCard(card);
      let groupObj = key ? findGroupByNameOrId(key) : null;

      if (!groupObj && list[idx]) {
        groupObj = list[idx];
        key = groupObj.id || groupObj.name || groupObj.group_name || '';
      }
      if (key) card.dataset.ramcoGroupKey = String(key);

      ensureCardNameVisible(card, groupObj, key);

      if (actions) {
        const editBtn = actions.querySelector('button[title="Edit group"]');
        if (editBtn) {
          editBtn.dataset.groupKey = String(key);
          editBtn.onclick = (e) => {
            e.preventDefault();
            e.stopPropagation();
            window.openRamcoEditGroup(key);
          };
        }
      }

      card.onclick = (e) => {
        if (e.target.closest('button')) return;
        if (statusText === 'Planning') {
          window.openRamcoEditGroup(key);
        } else if (typeof openDrawer === 'function') {
          openDrawer((groupObj && groupObj.name) || key, 'group');
        }
      };
    });
  }

  const origRenderAll = window.renderAll;
  if (typeof origRenderAll === 'function') {
    window.renderAll = function() {
      const res = origRenderAll.apply(this, arguments);
      bindEditButtons();
      return res;
    };
  }
  document.addEventListener('DOMContentLoaded', bindEditButtons);
  setTimeout(bindEditButtons, 400);
})();
</script>
`;

const startTag = '<script id="ramco-edit-group-script">';
const endTag = '</script>';
const sIdx = html.indexOf(startTag);
const eIdx = sIdx !== -1 ? html.indexOf(endTag, sIdx) : -1;

if (sIdx !== -1 && eIdx !== -1) {
  html = html.slice(0, sIdx) + replacementScript.trim() + html.slice(eIdx + endTag.length);
} else {
  const bodyEnd = html.lastIndexOf('</body>');
  if (bodyEnd === -1) {
    console.error('Could not find </body>');
    process.exit(1);
  }
  html = html.slice(0, bodyEnd) + replacementScript + html.slice(bodyEnd);
}

fs.writeFileSync(file, html, 'utf8');
console.log('Updated Edit modal binding, ID display, Type removal, and Dashboard group names.');
`;