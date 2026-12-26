const fs = require('fs');
const p = 'index.html';
let html = fs.readFileSync(p, 'utf8');

const fixedPayload = `const payload = {
    group_name: name,
    trip_code: code,
    type: type,
    total_pilgrims: Number(document.getElementById('gm-capacity').value || 0),
    departure_date: document.getElementById('gm-start').value || null,
    return_date: document.getElementById('gm-end').value || null,
    status: document.getElementById('gm-status').value,
    economy_price: Number(document.getElementById('gm-eco').value || 0),
    standard_price: Number(document.getElementById('gm-std').value || 0),
    vip_price: Number(document.getElementById('gm-vip').value || 0),
    visa_price: Number(document.getElementById('gm-visa').value || 0),
    flight_price: Number(document.getElementById('gm-flight').value || 0)
  };`;

const replaced = html.replace(
  /const payload\s*=\s*\{[\s\S]*?flight_ticket_price\s*:\s*Number\([^)]*\)\s*\};/,
  fixedPayload
);

if (replaced === html) {
  console.log('WARNING: payload pattern not found. Trying simple replacements...');
  html = html
    .replace(/capacity\s*:\s*Number/g, 'total_pilgrims: Number')
    .replace(/flight_ticket_price\s*:/g, 'flight_price:')
    .replace(/package_type\s*:\s*type/g, 'type: type');
} else {
  html = replaced;
}

fs.writeFileSync(p, html, 'utf8');
console.log('saveGroup payload fixed');