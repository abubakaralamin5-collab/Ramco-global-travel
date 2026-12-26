const fs = require('fs');
const file = 'index.html';
let html = fs.readFileSync(file, 'utf8');

if (html.includes('RAMCO_EDIT_GROUP_MODAL_V1')) {
  console.log('Already patched.');
  process.exit(0);
}

const modalHtml = `
<!-- RAMCO_EDIT_GROUP_MODAL_V1 -->
<div id="ramco-edit-group-modal" style="display:none;position:fixed;inset:0;background:rgba(0,0,0,0.52);z-index:9999;align-items:center;justify-content:center;padding:16px;">
  <div style="background:#FAF7F2;border:1px solid #DFD4C8;border-radius:14px;width:100%;max-width:560px;max-height:90vh;overflow-y:auto;padding:22px;box-shadow:0 20px 50px rgba(0,0,0,0.35);color:#2d1b11;font-family:inherit;">
    <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:14px;">
      <div>
        <h3 id="reg-title" style="margin:0;font-size:18px;font-weight:700;color:#B86140;">Edit Travel Group</h3>
        <p style="margin:2px 0 0;font-size:12px;color:#8C7A6B;">Update details or switch status to Open when ready.</p>
      </div>
      <button type="button" onclick="closeRamcoEditModal()" style="width:32px;height:32px;border-radius:999px;border:1px solid #CBBBA9;background:#fff;cursor:pointer;font-size:18px;line-height:1;">&times;</button>
    </div>

    <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin-bottom:16px;">
      <div>
        <label style="display:block;font-size:12px;font-weight:600;margin-bottom:4px;">Group Name</label>
        <input id="reg-name" type="text" style="width:100%;padding:8px 10px;border-radius:8px;border:1px solid #CFC0B2;background:#EFE9E1;font-size:13px;" />
      </div>
      <div>
        <label style="display:block;font-size:12px;font-weight:600;margin-bottom:4px;">Trip Code</label>
        <input id="reg-code" type="text" readonly style="width:100%;padding:8px 10px;border-radius:8px;border:1px solid #CFC0B2;background:#E5DFD5;font-size:13px;font-family:monospace;" />
      </div>
      <div>
        <label style="display:block;font-size:12px;font-weight:600;margin-bottom:4px;">Status</label>
        <select id="reg-status" style="width:100%;padding:8px 10px;border-radius:8px;border:1px solid #CFC0B2;background:#EFE9E1;font-size:13px;">
          <option value="Planning">Planning</option>
          <option value="Open">Open</option>
          <option value="Closed">Closed</option>
        </select>
      </div>
      <div>
        <label style="display:block;font-size:12px;font-weight:600;margin-bottom:4px;">Capacity</label>
        <input id="reg-capacity" type="number" min="1" style="width:100%;padding:8px 10px;border-radius:8px;border:1px solid #CFC0B2;background:#EFE9E1;font-size:13px;" />
      </div>
      <div>
        <label style="display:block;font-size:12px;font-weight:600;margin-bottom:4px;">Departure Date</label>
        <input id="reg-start" type="date" style="width:100%;padding:8px 10px;border-radius:8px;border:1px solid #CFC0B2;background:#EFE9E1;font-size:13px;" />
      </div>
      <div>
        <label style="display:block;font-size:12px;font-weight:600;margin-bottom:4px;">Return Date</label>
        <input id="reg-end" type="date" style="width:100%;padding:8px 10px;border-radius:8px;border:1px solid #CFC0B2;background:#EFE9E1;font-size:13px;" />
      </div>
      <div>
        <label style="display:block;font-size:12px;font-weight:600;margin-bottom:4px;">Economy Price (₦)</label>
        <input id="reg-eco" type="number" min="0" style="width:100%;padding:8px 10px;border-radius:8px;border:1px solid #CFC0B2;background:#EFE9E1;font-size:13px;" />
      </div>
      <div>
        <label style="display:block;font-size:12px;font-weight:600;margin-bottom:4px;">Standard Price (₦)</label>
        <input id="reg-std" type="number" min="0" style="width:100%;padding:8px 10px;border-radius:8px;border:1px solid #CFC0B2;background:#EFE9E1;font-size:13px;" />
      </div>
    </div>

    <div style="display:flex;justify-content:flex-end;gap:8px;padding-top:12px;border-top:1px solid #E3D8CC;">
      <button type="button" onclick="closeRamcoEditModal()" style="padding:8px 14px;border-radius:8px;border:1px solid #CBBBA9;background:#fff;cursor:pointer;font-size:13px;">Cancel</button>
      <button type="button" onclick="saveRamcoEditedGroup()" style="padding:8px 16px;border-radius:8px;border:1px solid #7E391F;background:#B86140;color:#fff;font-weight:600;cursor:pointer;font-size:13px;">Save Changes</button>
    </div>
  </div>
</div>
`;

const scriptHtml = `
<script id="ramco-edit-group-script">
(function() {
  let activeGroupObj = null;
  let originalGroupName = '';

  function findGroupByName(name) {
    if (typeof state === 'undefined' || !Array.isArray(state.groups)) return null;
    return state.groups.find(g => (g.name || g.group_name || g.title) === name) || null;
  }

  window.closeRamcoEditModal = function() {
    const m = document.getElementById('ramco-edit-group-modal');
    if (m) m.style.display = 'none';
    activeGroupObj = null;
    originalGroupName = '';
  };

  window.openRamcoEditGroup = function(groupName) {
    const g = findGroupByName(groupName);
    activeGroupObj = g;
    originalGroupName = groupName;

    document.getElementById('reg-title').textContent = (g && (g.status === 'Planning'))
      ? 'Continue Planning: ' + groupName
      : 'Edit Group: ' + groupName;
    document.getElementById('reg-name').value = (g && (g.name || g.group_name)) || groupName;
    document.getElementById('reg-code').value = (g && (g.code || g.trip_code || g.id)) || '';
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
  };

  function bindEditButtons() {
    document.querySelectorAll('.group-card').forEach(card => {
      const badge = card.querySelector('.badge');
      const statusText = badge ? badge.textContent.trim() : '';
      const actions = card.querySelector('.ramco-card-actions');
      let groupName = card.dataset.ramcoGroupName || '';

      if (!groupName) {
        const titleEl = card.querySelector('.font-bold, h3, h4');
        groupName = titleEl ? titleEl.textContent.trim() : '';
        card.dataset.ramcoGroupName = groupName;
      }

      if (actions) {
        const editBtn = actions.querySelector('button[title="Edit group"]');
        if (editBtn) {
          editBtn.onclick = (e) => {
            e.preventDefault();
            e.stopPropagation();
            window.openRamcoEditGroup(groupName);
          };
        }
      }

      card.onclick = (e) => {
        if (e.target.closest('button')) return;
        if (statusText === 'Planning') {
          window.openRamcoEditGroup(groupName);
        } else if (typeof openDrawer === 'function') {
          openDrawer(groupName, 'group');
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
  setTimeout(bindEditButtons, 500);
})();
</script>
`;

const bodyEnd = html.lastIndexOf('</body>');
if (bodyEnd === -1) {
  console.error('Could not find </body>');
  process.exit(1);
}
html = html.slice(0, bodyEnd) + modalHtml + scriptHtml + html.slice(bodyEnd);
fs.writeFileSync(file, html, 'utf8');
console.log('Added Edit Group modal and wired edit/planning clicks.');