// "Talk to a Staff" — sign in with Google first, then the request is sent
// straight into the customer's private chat with staff (no separate request list).
document.getElementById('apptdate').min = new Date().toISOString().split('T')[0];

function setView(view) {
  document.getElementById('req-gate').style.display        = view === 'gate' ? '' : 'none';
  document.getElementById('req-unavailable').style.display = view === 'unavailable' ? '' : 'none';
  document.getElementById('req-form').style.display        = view === 'form' ? '' : 'none';
  document.getElementById('req-sub').style.display         = view === 'form' ? 'none' : '';
}

function refreshView() {
  var s = window.DPLAuth && DPLAuth.get();
  if (s) {
    var u = s.user, full = u.name || '';
    document.getElementById('req-email-shown').textContent = u.email;
    var f = document.getElementById('fname'), l = document.getElementById('lname');
    if (!f.value) f.value = u.givenName || full.split(' ')[0] || '';
    if (!l.value) l.value = u.familyName || full.split(' ').slice(1).join(' ') || '';
    setView('form');
  } else {
    setView('gate');
    if (window.DPLAuth) DPLAuth.renderButton(document.getElementById('req-google-btn'), { width: 280 });
  }
}

function initRequestPage() {
  // Is Google sign-in set up on the server at all?
  fetch('/api/auth/google-config').then(function (r) { return r.json(); }).then(function (j) {
    if (!(j && j.data && j.data.clientId)) { setView('unavailable'); return; }
    var settled = false;
    var t = setTimeout(function () { if (!settled) setView('unavailable'); }, 8000);  // Google script blocked/offline
    DPLAuth.whenReady(function () { settled = true; clearTimeout(t); refreshView(); });
    DPLAuth.onChange(refreshView);
  }).catch(function () { setView('unavailable'); });
}
document.addEventListener('DOMContentLoaded', initRequestPage);

async function submitForm() {
  var s = DPLAuth.get();
  if (!s) { refreshView(); return; }
  var fname   = document.getElementById('fname').value.trim();
  var lname   = document.getElementById('lname').value.trim();
  var phone   = document.getElementById('phone').value.trim();
  var dept    = document.getElementById('department').value;
  var date    = document.getElementById('apptdate').value;
  var details = document.getElementById('symptoms').value.trim();

  if (!fname || !lname || !phone || !dept || !date) {
    alert('Please fill in all required fields (marked with *).');
    return;
  }

  var btn = document.querySelector('.form-submit');
  btn.disabled = true; btn.textContent = 'Sending…';
  try {
    var r = await fetch('/api/chat/request', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + s.token },
      body: JSON.stringify({ name: fname + ' ' + lname, phone: phone, service: dept, date: date, message: details })
    });
    var j = await r.json().catch(function () { return {}; });
    if (r.status === 401) { DPLAuth.signOut(); throw new Error(j.message || 'Please sign in again.'); }
    if (!r.ok) throw new Error(j.message || 'Something went wrong.');
  } catch (err) {
    btn.disabled = false; btn.textContent = 'Send Request';
    alert('Sorry, we could not send your request: ' + err.message);
    return;
  }
  btn.disabled = false; btn.textContent = 'Send Request';

  var note = document.getElementById('modal-ai-note');
  if (note) note.textContent = 'Thank you, ' + fname + '! Your request is now in your chat with our staff. Replies will appear there, so you can come back to it anytime.';
  document.getElementById('modal').classList.add('open');
}

function openMyChat() {
  closeModal();
  if (window.DPLChat) DPLChat.open();
}

function closeModal() {
  document.getElementById('modal').classList.remove('open');
  ['phone', 'department', 'apptdate', 'symptoms'].forEach(function (id) {
    var el = document.getElementById(id);
    if (el) el.value = '';
  });
}

document.getElementById('modal').addEventListener('click', function (e) {
  if (e.target === this) closeModal();
});

document.querySelectorAll('.mobile-menu a').forEach(function (a) {
  a.addEventListener('click', function () {
    document.querySelector('.mobile-menu').classList.remove('open');
  });
});
