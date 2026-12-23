(() => {
  const script = document.currentScript;
  if (!(script instanceof HTMLScriptElement)) return;
  const chatbotId = script.dataset.chatbotId;
  const supabaseUrl = script.dataset.supabaseUrl;
  const anonKey = script.dataset.anonKey;
  if (!chatbotId || !supabaseUrl || !anonKey) {
    console.error("ChatFlow widget is missing its assistant ID or public Supabase configuration.");
    return;
  }
  if (document.querySelector(`[data-chatflow-root="${chatbotId}"]`)) return;

  const color = /^#[0-9a-f]{6}$/i.test(script.dataset.color || "") ? script.dataset.color : "#4169f5";
  const shadowHost = document.createElement("div");
  shadowHost.dataset.chatflowRoot = chatbotId;
  document.body.append(shadowHost);
  const root = shadowHost.attachShadow({ mode: "open" });
  const style = document.createElement("style");
  style.textContent = `
    :host{--cf-color:${color};font-family:Inter,ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif;color:#243148}
    *{box-sizing:border-box}button,input{font:inherit}
    .cf-launcher{position:fixed;right:24px;bottom:24px;z-index:2147483645;width:58px;height:58px;border:0;border-radius:50%;display:grid;place-items:center;background:var(--cf-color);color:white;box-shadow:0 7px 22px #192a4840;cursor:pointer;transition:transform .2s,box-shadow .2s}
    .cf-launcher:hover{transform:translateY(-2px);box-shadow:0 10px 28px #192a4855}
    .cf-launcher svg{width:24px;height:24px}
    .cf-panel{position:fixed;right:24px;bottom:94px;z-index:2147483645;width:min(365px,calc(100vw - 32px));height:min(500px,calc(100dvh - 120px));min-height:320px;display:none;flex-direction:column;overflow:hidden;border:1px solid #e6eaf1;border-radius:17px;background:#fff;box-shadow:0 18px 55px #1c2b4833;animation:cf-show .18s ease-out}
    .cf-panel.cf-open{display:flex}@keyframes cf-show{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:translateY(0)}}
    .cf-head{padding:15px;display:flex;align-items:center;gap:10px;color:#fff;background:var(--cf-color)}
    .cf-logo{width:34px;height:34px;display:grid;place-items:center;border:1px solid #ffffff50;border-radius:10px;background:#ffffff25}
    .cf-head-copy{flex:1;min-width:0}.cf-head-copy strong,.cf-head-copy small{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.cf-head-copy strong{font-size:13px}.cf-head-copy small{margin-top:3px;color:#ffffffc9;font-size:10px}
    .cf-close{width:30px;height:30px;display:grid;place-items:center;border:0;border-radius:8px;color:#fff;background:#ffffff1a;cursor:pointer}
    .cf-messages{flex:1;overflow-y:auto;padding:16px 13px;background:#fff}
    .cf-row{display:flex;align-items:flex-start;gap:7px;margin:0 0 12px}.cf-row.cf-user{justify-content:flex-end}
    .cf-bot-mark{width:25px;height:25px;flex:0 0 auto;display:grid;place-items:center;border-radius:8px;color:#fff;background:var(--cf-color);font-size:12px}
    .cf-bubble{max-width:83%;padding:10px 11px;border-radius:12px;color:#4e5b70;background:#f1f3f8;font-size:12px;line-height:1.55;white-space:pre-wrap;overflow-wrap:anywhere}
    .cf-user .cf-bubble{color:#fff;background:var(--cf-color);border-top-right-radius:4px}
    .cf-bot:not(.cf-user) .cf-bubble{border-top-left-radius:4px}
    .cf-typing{color:#8290a4!important}.cf-error{color:#9e3b4c!important;background:#fff0f2!important}
    .cf-form{padding:11px;border-top:1px solid #edf0f5;display:flex;gap:7px}
    .cf-input{flex:1;min-width:0;padding:10px 11px;border:1px solid #e3e7ef;border-radius:9px;outline:none;color:#344158;font-size:12px}
    .cf-input:focus{border-color:var(--cf-color)}.cf-send{width:39px;height:39px;flex:0 0 auto;display:grid;place-items:center;border:0;border-radius:9px;color:#fff;background:var(--cf-color);cursor:pointer}
    .cf-send:disabled{opacity:.5;cursor:not-allowed}    .cf-foot{padding:0 10px 8px;display:flex;justify-content:space-between;align-items:center;color:#a1aab8;font-size:9px}
    .cf-contact-toggle{padding:0;border:0;color:var(--cf-color);background:none;font-size:9px;cursor:pointer}
    .cf-contact-form{padding:9px 11px;display:grid;grid-template-columns:1fr 1fr;gap:6px;border-top:1px solid #edf0f5;background:#fafbfe}
    .cf-contact-form[hidden]{display:none}
    .cf-contact-form input{min-width:0;padding:8px;border:1px solid #e3e7ef;border-radius:7px;outline:none;font-size:10px}
    .cf-contact-form input:focus{border-color:var(--cf-color)}
    .cf-contact-form button{grid-column:1/-1;padding:7px;border:0;border-radius:7px;color:#fff;background:var(--cf-color);font-size:10px;cursor:pointer}
    @media(max-width:480px){.cf-panel{right:12px;bottom:82px;height:min(520px,calc(100dvh - 100px))}.cf-launcher{right:16px;bottom:16px}}
  `;
  root.append(style);
  const launcher = document.createElement("button");
  launcher.className = "cf-launcher";
  launcher.type = "button";
  launcher.setAttribute("aria-label", "Open customer support chat");
  launcher.setAttribute("aria-expanded", "false");
  launcher.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 11.5a8.4 8.4 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.4 8.4 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8z"/></svg>';
  const panel = document.createElement("section");
  panel.className = "cf-panel";
  panel.setAttribute("aria-label", "Customer support chat");
  panel.innerHTML = `
    <header class="cf-head"><span class="cf-logo" aria-hidden="true">✦</span><span class="cf-head-copy"><strong></strong><small>Ask us a question</small></span><button class="cf-close" type="button" aria-label="Close chat">×</button></header>
    <div class="cf-messages" aria-live="polite"></div>
    <form class="cf-form"><input class="cf-input" maxlength="2000" placeholder="Type your message..." aria-label="Your message" autocomplete="off" required><button class="cf-send" aria-label="Send message" type="submit"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/></svg></button></form>
    <form class="cf-contact-form" hidden><input class="cf-contact-name" maxlength="160" placeholder="Your name (optional)" aria-label="Your name"><input class="cf-contact-email" type="email" maxlength="320" placeholder="Email address" aria-label="Email address" required><button type="submit">Save contact details</button></form>
    <div class="cf-foot"><button class="cf-contact-toggle" type="button">Leave contact details (optional)</button><span>Powered by ChatFlow AI</span></div>
  `;
  root.append(launcher, panel);
  const messages = panel.querySelector(".cf-messages");
  const form = panel.querySelector("form");
  const input = panel.querySelector("input");
  const send = panel.querySelector(".cf-send");
  const contactForm = panel.querySelector(".cf-contact-form");
  const contactToggle = panel.querySelector(".cf-contact-toggle");
  let customerName = "";
  let customerEmail = "";
  const toggle = (open) => {
    panel.classList.toggle("cf-open", open);
    launcher.setAttribute("aria-expanded", String(open));
    if (open) input.focus();
  };
  panel.querySelector(".cf-head-copy strong").textContent = script.dataset.name || "Customer support";
  const greeting = document.createElement("div");
  greeting.className = "cf-row cf-bot";
  const greetingMark = document.createElement("span");
  greetingMark.className = "cf-bot-mark";
  greetingMark.textContent = "✦";
  const greetingBubble = document.createElement("div");
  greetingBubble.className = "cf-bubble";
  greetingBubble.textContent = script.dataset.welcome || "Hi there! How can I help you today?";
  greeting.append(greetingMark, greetingBubble);
  messages.append(greeting);
  launcher.addEventListener("click", () => toggle(!panel.classList.contains("cf-open")));
  panel.querySelector(".cf-close").addEventListener("click", () => toggle(false));
  contactToggle.addEventListener("click", () => {
    contactForm.hidden = !contactForm.hidden;
    if (!contactForm.hidden) contactForm.querySelector("input[type=email]").focus();
  });
  contactForm.addEventListener("submit", (event) => {
    event.preventDefault();
    customerName = contactForm.querySelector(".cf-contact-name").value.trim();
    customerEmail = contactForm.querySelector(".cf-contact-email").value.trim();
    if (!customerEmail) return;
    contactForm.hidden = true;
    contactToggle.textContent = "Contact details saved";
  });
  let conversationId = null;
  function addMessage(text, role, extraClass = "") {
    const row = document.createElement("div");
    row.className = `cf-row ${role === "user" ? "cf-user" : "cf-bot"}`;
    if (role === "bot") {
      const mark = document.createElement("span");
      mark.className = "cf-bot-mark";
      mark.textContent = "✦";
      row.append(mark);
    }
    const bubble = document.createElement("div");
    bubble.className = `cf-bubble ${extraClass}`;
    bubble.textContent = text;
    row.append(bubble);
    messages.append(row);
    messages.scrollTop = messages.scrollHeight;
    return row;
  }
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const text = input.value.trim();
    if (!text || send.disabled) return;
    addMessage(text, "user");
    input.value = "";
    send.disabled = true;
    const typing = addMessage("Thinking…", "bot", "cf-typing");
    try {
      const result = await fetch(`${supabaseUrl.replace(/\/$/, "")}/functions/v1/chat`, {
        method: "POST",
        headers: { "content-type": "application/json", apikey: anonKey, authorization: `Bearer ${anonKey}` },
        body: JSON.stringify({ chatbotId, message: text, conversationId, customerName, customerEmail }),
      });
      const data = await result.json();
      typing.remove();
      if (!result.ok) throw new Error(typeof data.error === "string" ? data.error : "The assistant could not reply just now.");
      conversationId = data.conversationId;
      addMessage(typeof data.reply === "string" ? data.reply : "I'm sorry, I don't have a response right now.", "bot");
      if (data.contactSaveError) addMessage("Your contact details could not be saved. Please contact the business directly by email.", "bot", "cf-error");
    } catch (error) {
      typing.remove();
      addMessage(error instanceof Error ? error.message : "The chat service is temporarily unavailable.", "bot", "cf-error");
    } finally {
      send.disabled = false;
      input.focus();
    }
  });
})();
