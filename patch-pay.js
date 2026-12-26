const fs = require('fs');
const path = 'index.html';
let html = fs.readFileSync(path, 'utf8');
const start = html.indexOf('async function savePayment()');
const end = html.indexOf('async function saveVisa()');
if (start === -1 || end === -1) {
  console.error('Could not find savePayment/saveVisa boundaries');
  process.exit(1);
}
const replacement = `async function savePayment() {
    const amount = Number(document.getElementById('pay-amount').value) || 0;
    if (amount <= 0) return alert('Enter a valid amount.');
    const selectedId = document.getElementById('pay-customer').value;
    const cust = state.customers.find(c => c.id === selectedId || c.dbId === selectedId);
    if (!cust) return alert('Selected customer not found.');
    const isUuid = v => /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(String(v || ''));
    let pilgrimUuid = isUuid(cust.dbId) ? cust.dbId : (isUuid(cust.id) ? cust.id : null);
    if (!pilgrimUuid && cust.id) {
        const { data: row } = await supabaseClient.from('customers').select('id').eq('customer_id', cust.id).maybeSingle();
        if (row?.id) pilgrimUuid = row.id;
    }
    if (!pilgrimUuid) return alert('Customer UUID not found in Supabase.');
    const recNo = 'REC-' + String(state.payments.length + 1).padStart(3, '0');
    const paymentObj = {
        id: recNo,
        companyId: currentCompanyId,
        customerId: pilgrimUuid,
        fullName: cust.name,
        groupId: cust.group,
        packageType: cust.package,
        packagePrice: (Number(cust.paid) || 0) + (Number(cust.balance) || 0),
        amount,
        date: new Date().toISOString().split('T')[0],
        method: document.getElementById('pay-method').value,
        paymentType: 'Installment',
        status: 'Paid',
        notes: ''
    };
    const { error } = await supabaseClient.from('payments').insert(mapObjToRow(paymentObj, DB_MAP.payments.cols));
    if (reportDbError('save payment', error)) return;
    const nextPaid = (Number(cust.paid) || 0) + amount;
    const nextBal = Math.max(0, (Number(cust.balance) || 0) - amount);
    const { error: updErr } = await supabaseClient.from('customers').update({ paid_amount: nextPaid, balance: nextBal }).eq('id', pilgrimUuid);
    if (reportDbError('update customer balance', updErr)) return;
    await loadFromSupabase();
    closeModal('payment-modal');
}
`;
html = html.slice(0, start) + replacement + html.slice(end);
fs.writeFileSync(path, html, 'utf8');
console.log('Patched savePayment successfully');