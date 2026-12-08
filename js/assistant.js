/* ============================================================
   Nestie – StudyNest AI assistant (Part C prototype)
   Customer enquiry assistant + lead qualification chatbot.
   This prototype uses intent matching with pre-written answers.
   In production, the same flow would call an LLM (e.g. Microsoft
   Copilot Studio / Azure OpenAI) grounded on StudyNest's FAQs and listings.
   ============================================================ */
(function () {
  var track = function (n, p) { if (window.snTrack) window.snTrack(n, p || {}); };
  var UNIS = { unimelb: 'University of Melbourne', rmit: 'RMIT University', monash: 'Monash (Clayton)', deakin: 'Deakin (Burwood)', swinburne: 'Swinburne', latrobe: 'La Trobe' };

  var KB = [
    { intent: 'bond', keys: ['bond', 'deposit', 'rtba'], a: 'A bond is a security deposit, usually up to 4 weeks’ rent. In Victoria it must be lodged with the Residential Tenancies Bond Authority (RTBA), not kept by the landlord, and you get confirmation once it is lodged. <a href="guide-avoid-rental-scams.html#bond">Read our bond guide</a>.' },
    { intent: 'scam', keys: ['scam', 'safe', 'fake', 'trust', 'fraud', 'legit'], a: 'Every StudyNest host is identity-checked and every room is confirmed on a live video walkthrough before it is listed. Your payment is held until you move in. Never pay anyone for a room you haven’t seen. <a href="guide-avoid-rental-scams.html">Warning signs of rental scams</a>.' },
    { intent: 'inspection', keys: ['inspection', 'video', 'view', 'see the room', 'tour'], a: 'Pick a room and click “Book inspection”. We arrange a live video call with the host at a time that suits your time zone, so you can see the room, kitchen and street before you commit.' },
    { intent: 'bills', keys: ['bill', 'electric', 'internet', 'wifi', 'gas', 'water'], a: 'Each listing shows whether bills are included. Where bills are extra, ask the host for the usual monthly cost during your video inspection. You can filter for “Bills included” on the <a href="find-a-room.html">Find a Room</a> page.' },
    { intent: 'price', keys: ['price', 'cost', 'cheap', 'rent', 'budget', 'expensive', 'afford'], a: 'Rooms on StudyNest range from about $280 to $460 per week in our sample listings. Share houses and homestays are usually cheaper than studios. Want me to find rooms within your budget?', next: 'offerSearch' },
    { intent: 'host', keys: ['host', 'list my', 'landlord', 'rent out', 'my room'], a: 'Listing is free, and a small fee applies only when a room is booked. <a href="contact.html?type=host#enquiry">Register your room here</a> and we will arrange a quick verification call.' },
    { intent: 'human', keys: ['human', 'person', 'agent', 'call', 'talk', 'contact', 'email'], a: 'No problem. Leave your email and the StudyNest team will reply within one business day.', next: 'askEmail' }
  ];

  /* ---------- Build widget ---------- */
  var root = document.createElement('div');
  root.className = 'nestie';
  root.innerHTML =
    '<button class="nestie-fab" aria-label="Open StudyNest assistant"><span class="nestie-dot"></span>Ask Nestie</button>' +
    '<section class="nestie-panel" hidden aria-label="StudyNest assistant">' +
      '<header><div><b>Nestie</b><span>StudyNest AI assistant &middot; prototype</span></div><button class="nestie-close" aria-label="Close assistant">&times;</button></header>' +
      '<div class="nestie-log" aria-live="polite"></div>' +
      '<div class="nestie-quick"></div>' +
      '<form class="nestie-input"><label class="sr" for="nestie-text">Message</label><input id="nestie-text" autocomplete="off" placeholder="Ask about rooms, bonds, scams..."><button aria-label="Send">&#10148;</button></form>' +
    '</section>';
  document.body.appendChild(root);

  var fab = root.querySelector('.nestie-fab'), panel = root.querySelector('.nestie-panel');
  var log = root.querySelector('.nestie-log'), quick = root.querySelector('.nestie-quick');
  var form = root.querySelector('.nestie-input'), input = root.querySelector('#nestie-text');
  var lead = {}, step = null, started = false;

  function say(html, who) {
    var m = document.createElement('div');
    m.className = 'msg ' + (who || 'bot');
    m.innerHTML = html;
    log.appendChild(m); log.scrollTop = log.scrollHeight;
  }
  function botSay(html, delay) {
    setTimeout(function () { say(html, 'bot'); }, delay || 350);
  }
  function chips(list) {
    quick.innerHTML = '';
    list.forEach(function (c) {
      var b = document.createElement('button'); b.type = 'button'; b.textContent = c.label;
      b.addEventListener('click', function () { say(c.label, 'user'); c.fn(); });
      quick.appendChild(b);
    });
  }
  function menu() {
    chips([
      { label: 'Find me a room', fn: startSearch },
      { label: 'Is StudyNest safe?', fn: function () { answer('safe'); } },
      { label: 'What is a bond?', fn: function () { answer('bond'); } },
      { label: 'Video inspections', fn: function () { answer('inspection'); } },
      { label: 'Talk to a person', fn: function () { answer('contact'); } }
    ]);
  }

  /* ---------- Open / close ---------- */
  fab.addEventListener('click', function () {
    panel.hidden = false; fab.hidden = true; input.focus();
    track('chat_open', { page_path: location.pathname });
    if (!started) {
      started = true;
      say('Hi! I’m Nestie 👋 I can help you find a verified room near your university, or answer questions about renting in Melbourne. What would you like to do?');
      menu();
    }
  });
  root.querySelector('.nestie-close').addEventListener('click', function () { panel.hidden = true; fab.hidden = false; });

  /* ---------- FAQ answers (intent matching) ---------- */
  function answer(text) {
    var t = text.toLowerCase();
    for (var i = 0; i < KB.length; i++) {
      if (KB[i].keys.some(function (k) { return t.indexOf(k) !== -1; })) {
        var item = KB[i];
        track('chat_intent', { intent: item.intent });
        botSay(item.a);
        if (item.next === 'offerSearch') setTimeout(function () { chips([{ label: 'Yes, find rooms', fn: startSearch }, { label: 'No thanks', fn: menu }]); }, 400);
        else if (item.next === 'askEmail') { step = 'email'; quick.innerHTML = ''; }
        else setTimeout(menu, 400);
        return;
      }
    }
    if (/room|house|studio|stay|accommodation|place to live|homestay/.test(t)) { startSearch(); return; }
    track('chat_intent', { intent: 'fallback' });
    botSay('Sorry, I’m not sure about that yet. I can find rooms or answer questions about bonds, scams, bills and inspections. Or I can pass your question to the team.');
    setTimeout(function () { chips([{ label: 'Find me a room', fn: startSearch }, { label: 'Talk to a person', fn: function () { answer('contact'); } }]); }, 400);
  }

  /* ---------- Lead qualification flow ---------- */
  function startSearch() {
    lead = {}; step = null;
    botSay('Great! Which university will you study at?');
    setTimeout(function () {
      chips(Object.keys(UNIS).map(function (k) { return { label: UNIS[k], fn: function () { lead.uni = k; askBudget(); } }; }));
    }, 400);
  }
  function askBudget() {
    botSay('What is your weekly budget?');
    setTimeout(function () {
      chips([300, 350, 400, 500].map(function (v) { return { label: 'Up to $' + v, fn: function () { lead.budget = v; askMove(); } }; }));
    }, 400);
  }
  function askMove() {
    botSay('When do you plan to move in?');
    setTimeout(function () {
      chips([
        { label: 'Within 1 month', fn: function () { lead.move = '0-1 months'; results(); } },
        { label: 'In 1–3 months', fn: function () { lead.move = '1-3 months'; results(); } },
        { label: 'In 3+ months', fn: function () { lead.move = '3+ months'; results(); } }
      ]);
    }, 400);
  }
  function results() {
    var rooms = (window.SN_ROOMS || []).filter(function (r) { return r.uni === lead.uni && r.price <= lead.budget; });
    lead.score = lead.move === '3+ months' ? 'warm' : 'hot';
    track('chat_lead_qualified', { university: lead.uni, budget: lead.budget, move_in: lead.move, lead_score: lead.score, matches: rooms.length });
    var url = 'find-a-room.html?uni=' + lead.uni + '&budget=' + lead.budget + '&utm_source=nestie&utm_medium=chatbot&utm_campaign=lead_qualification';
    var html;
    if (rooms.length) {
      html = 'I found <b>' + rooms.length + '</b> verified room' + (rooms.length > 1 ? 's' : '') + ' near ' + UNIS[lead.uni] + ' within $' + lead.budget + '/week:' +
        rooms.slice(0, 2).map(function (r) { return '<div class="mini-room"><b>' + r.title + '</b><br>' + r.suburb + ' &middot; $' + r.price + '/wk &middot; ' + r.travel + '</div>'; }).join('') +
        '<a class="btn btn-teal btn-sm" style="margin-top:.5rem;color:#fff" href="' + url + '">See matching rooms</a>';
    } else {
      html = 'There are no rooms near ' + UNIS[lead.uni] + ' within $' + lead.budget + '/week right now. Leave your email and we’ll alert you when one is listed.';
    }
    botSay(html);
    setTimeout(function () {
      botSay('Would you like our team to send you personalised options and book a video inspection?', 200);
      chips([{ label: 'Yes, email me', fn: function () { step = 'email'; quick.innerHTML = ''; botSay('Please type your email address.'); } }, { label: 'Maybe later', fn: menu }]);
    }, 700);
  }

  /* ---------- Free text input ---------- */
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var t = input.value.trim(); if (!t) return;
    say(t.replace(/</g, '&lt;'), 'user'); input.value = '';
    if (step === 'email') {
      if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(t)) {
        step = null;
        track('generate_lead', { form_type: 'chatbot', lead_score: lead.score || 'unknown' });
        botSay('Thanks! ✅ Our team will email you within one business day' + (lead.uni ? ' with rooms near ' + UNIS[lead.uni] : '') + '. <i>(Prototype: no email is actually sent.)</i>');
        setTimeout(menu, 500);
      } else {
        botSay('That doesn’t look like an email address. Could you check it and try again?');
      }
      return;
    }
    answer(t);
  });
})();
