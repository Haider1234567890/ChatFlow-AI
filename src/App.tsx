import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import type { Session } from "@supabase/supabase-js";
import {
  ArrowDown, ArrowLeft, ArrowRight, ArrowUpRight, BarChart3, Bot, Check,
  CheckCircle2, ChevronDown, ChevronRight, CircleHelp, Clock3, Code2,
  CreditCard, ExternalLink, FileText, Globe2, Inbox, Layers3,
  LifeBuoy, LockKeyhole, LogOut, Menu, MessageCircle, MessageSquare,
  MoreHorizontal, Plus, Rocket, Search, Send, Settings2, ShieldCheck,
  Sparkles, TrendingUp, Users, X, Zap,
} from "lucide-react";
import { supabase } from "./lib/supabase";

type Page = "overview" | "chatbots" | "conversations" | "settings" | "admin";
type Business = { id: string; name: string; conversation_retention_days: number };
type Chatbot = {
  id: string;
  name: string;
  description: string | null;
  welcome_message: string;
  primary_color: string;
  allowed_origins: string[];
  is_published: boolean;
  created_at: string;
  personality: string;
  tone: string;
};
type Conversation = {
  id: string;
  created_at: string;
  status: string;
  customer_email: string | null;
  summary: string | null;
};
type Message = { id: string; role: string; content: string; created_at: string };
type Subscription = { plan: "starter" | "pro" | "business"; status: string; stripe_customer_id: string | null };
type AuthMode = "login" | "signup" | "reset" | "update";
type BotFaq = { question: string; answer: string };

const plans = [
  { name: "Starter", price: "£19", description: "For small teams getting started.", features: ["1 AI chatbot", "500 AI messages / month", "Essential customization", "Email support"] },
  { name: "Pro", price: "£49", description: "For growing businesses ready to scale.", features: ["3 AI chatbots", "2,500 AI messages / month", "PDF knowledge uploads", "Advanced customization", "Conversation analytics"], popular: true },
  { name: "Business", price: "£99", description: "For teams with bigger ambitions.", features: ["10 AI chatbots", "10,000 AI messages / month", "Priority support", "Advanced analytics", "Multiple team members"] },
];

export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authMode, setAuthMode] = useState<AuthMode | null>(null);
  const [page, setPage] = useState<Page>("overview");
  const [mobileMenu, setMobileMenu] = useState(false);

  useEffect(() => {
    if (!supabase) {
      setAuthLoading(false);
      return;
    }
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setAuthLoading(false);
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, nextSession) => {
      setSession(nextSession);
      if (event === "PASSWORD_RECOVERY") setAuthMode("update");
      else if (nextSession) setAuthMode(null);
    });
    return () => subscription.unsubscribe();
  }, []);

  if (authLoading) return <div className="app-loading"><span className="brand-mark"><Sparkles size={18} /></span><span className="loading-dot" /></div>;
  if (session?.user && authMode === "update") return <AuthScreen mode={authMode} onMode={setAuthMode} onBack={() => setAuthMode(null)} />;
  if (session?.user) {
    return (
      <Dashboard
        session={session}
        page={page}
        onPage={setPage}
        mobileMenu={mobileMenu}
        setMobileMenu={setMobileMenu}
        onLogout={async () => { await supabase?.auth.signOut(); setPage("overview"); }}
      />
    );
  }
  if (authMode) return <AuthScreen mode={authMode} onMode={setAuthMode} onBack={() => setAuthMode(null)} />;
  return <Landing onAuth={setAuthMode} />;
}

function Logo({ light = false }: { light?: boolean }) {
  return <span className={`brand ${light ? "brand-light" : ""}`}><span className="brand-mark"><Sparkles size={17} strokeWidth={2.5} /></span><span>chatflow<span className="brand-ai">.ai</span></span></span>;
}

function Landing({ onAuth }: { onAuth: (mode: AuthMode) => void }) {
  const [faqOpen, setFaqOpen] = useState<number | null>(0);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [demoMessages, setDemoMessages] = useState<{ role: "user" | "bot"; text: string }[]>([
    { role: "bot", text: "Hi there! 👋 I’m the Northstar assistant. What can I help you with today?" },
    { role: "user", text: "Do you offer free delivery?" },
    { role: "bot", text: "Absolutely! Our sample business offers free UK delivery on orders over £50. Standard delivery takes 2–3 business days. 📦" },
  ]);
  const [demoQuestion, setDemoQuestion] = useState("");
  const faqs = [
    ["What is ChatFlow AI?", "ChatFlow AI helps businesses create AI-powered customer support assistants trained on their own business information, then add them to their website."],
    ["Do I need technical skills to set it up?", "No. Create your assistant in the dashboard, add your business information, and copy a small embed snippet onto your website."],
    ["Will the assistant make up answers?", "ChatFlow is designed to answer from the information you provide and to say when it doesn't know. You stay in control of what it knows."],
    ["Can I change plans later?", "Yes. Plans can be changed or cancelled at any time from your billing settings."],
  ];
  function sendDemoMessage(event: FormEvent) {
    event.preventDefault();
    const question = demoQuestion.trim();
    if (!question) return;
    const normalized = question.toLowerCase();
    const sampleAnswer = normalized.includes("delivery")
      ? "Our sample business offers free UK delivery on orders over £50. Standard delivery takes 2–3 business days."
      : normalized.includes("hour") || normalized.includes("open")
        ? "This sample business is open Monday to Friday, 9am–5pm. Add your own hours to your assistant's business information."
        : "This is a sample chat. Your assistant will answer from the business details and FAQs you provide, or say when it doesn't know.";
    setDemoMessages((messages) => [...messages, { role: "user", text: question }, { role: "bot", text: sampleAnswer }]);
    setDemoQuestion("");
  }
  return (
    <div className="landing">
      <header className="site-header">
        <div className="header-inner"><a href="#" className="logo-link"><Logo /></a>
          <nav className="main-nav"><a href="#features">Features</a><a href="#how-it-works">How it works</a><a href="#pricing">Pricing</a><a href="#faq">FAQ</a></nav>
          <div className="header-actions"><button className="button button-quiet" onClick={() => onAuth("login")}>Log in</button><button className="button button-primary button-small" onClick={() => onAuth("signup")}>Get started <ArrowRight size={15} /></button></div>
          <button className="mobile-nav-button" aria-label="Toggle navigation" aria-expanded={mobileMenuOpen} onClick={() => setMobileMenuOpen(!mobileMenuOpen)}>{mobileMenuOpen ? <X size={21} /> : <Menu size={21} />}</button>
        </div>
        {mobileMenuOpen && <nav className="mobile-nav-menu" aria-label="Mobile navigation">{[["Features", "#features"], ["How it works", "#how-it-works"], ["Pricing", "#pricing"], ["FAQ", "#faq"]].map(([label, href]) => <a key={href} href={href} onClick={() => setMobileMenuOpen(false)}>{label}<ArrowRight size={14} /></a>)}</nav>}
      </header>

      <main>
        <section className="hero">
          <div className="hero-grid">
            <div className="hero-copy">
              <div className="eyebrow"><span className="eyebrow-dot" /> YOUR ALWAYS-ON CUSTOMER TEAM</div>
              <h1>Your Business.<br />Your <span className="text-gradient">AI Assistant.</span></h1>
              <p className="hero-subtitle">Turn your business knowledge into helpful conversations. Automate customer support, delight every visitor, and get back to the work that matters.</p>
              <div className="hero-cta"><button className="button button-primary button-large" onClick={() => onAuth("signup")}>Get started for free <ArrowRight size={17} /></button><a className="text-link" href="#how-it-works"><span className="play-icon">▶</span> See how it works</a></div>
              <div className="hero-trust"><div className="avatar-stack"><span>J</span><span>A</span><span>M</span><span>+</span></div><div><div className="trust-stars">★★★★★</div><span>Made for teams who care</span></div><span className="trust-divider" /><span className="trust-secure"><ShieldCheck size={15} /> Built with privacy in mind</span></div>
            </div>
            <div className="hero-visual">
              <div className="orbit orbit-one" /><div className="orbit orbit-two" />
              <div className="glow glow-blue" /><div className="glow glow-purple" />
              <div className="floating-chip chip-one"><span className="chip-icon chip-green"><Check size={13} /></span><span>Instant answers</span></div>
              <div className="floating-chip chip-two"><span className="chip-icon chip-blue"><Zap size={13} fill="currentColor" /></span><span>Always online</span></div>
              <div className="demo-window">
                <div className="demo-topbar"><div className="demo-brand"><span className="demo-avatar"><Sparkles size={15} /></span><div><strong>Northstar assistant</strong><small>Typically replies instantly</small></div></div><MoreHorizontal size={19} /></div>
                <div className="demo-messages"><div className="demo-time">TODAY, 10:42 AM</div>
                  {demoMessages.map((message, index) => <div className={`demo-message ${message.role === "user" ? "user-message" : "bot-message"}`} key={index}>{message.role === "bot" && <span className="mini-avatar"><Sparkles size={12} /></span>}<div>{message.text}</div></div>)}
                  {demoMessages.length === 3 && <div className="demo-prompt">✨ Suggested reply <span>Track my order</span></div>}
                </div>
                <form className="demo-input" onSubmit={sendDemoMessage}><input value={demoQuestion} onChange={(event) => setDemoQuestion(event.target.value)} placeholder="Ask me anything..." aria-label="Ask the sample assistant a question" /><button className="send-button" aria-label="Send sample question"><ArrowUpRight size={15} /></button></form>
                <div className="demo-caption">INTERACTIVE SAMPLE — ANSWERS ARE ILLUSTRATIVE, NOT AI-GENERATED</div>
              </div>
              <div className="float-stat"><span className="stat-icon"><TrendingUp size={15} /></span><div><strong>+42%</strong><small>faster responses</small></div><span className="stat-chart">▂▃▂▅▆▄▇</span></div>
            </div>
          </div>
          <div className="hero-bottom"><span>THOUGHTFULLY MADE FOR MODERN TEAMS</span><div className="trusted-logos"><span><Layers3 size={15} /> northstar</span><span><Globe2 size={16} /> orbit</span><span>◈ <b>vertex</b></span><span><Zap size={15} /> daybreak</span><span>◌ <b>wellfound</b></span></div></div>
        </section>

        <section className="feature-section section-pad" id="features">
          <div className="section-heading"><span className="eyebrow"><span className="eyebrow-dot" /> LESS BUSYWORK. MORE GOOD WORK.</span><h2>Support that feels<br />like <span className="text-gradient">you.</span></h2><p>More than a chatbot. A genuinely useful teammate, trained on what makes your business yours.</p></div>
          <div className="feature-grid">
            <Feature icon={<MessageCircle />} tint="blue" title="Answers in your voice" text="Teach your assistant about your products, policies and FAQs. It gives grounded, helpful answers that sound like your brand." tag="YOUR KNOWLEDGE, ON TAP" />
            <Feature icon={<Clock3 />} tint="violet" title="Always there to help" text="Give customers a thoughtful response at any hour, so your team can focus where a human touch matters most." tag="24/7, WITHOUT THE BURNOUT" />
            <Feature icon={<BarChart3 />} tint="mint" title="Know what customers need" text="See real conversations and common questions. Spot gaps, resolve enquiries, and keep improving the experience." tag="INSIGHTS THAT ADD UP" />
          </div>
        </section>

        <section className="works-section section-pad" id="how-it-works">
          <div className="works-inner"><div className="section-heading works-heading"><span className="eyebrow"><span className="eyebrow-dot" /> SIMPLE BY DESIGN</span><h2>From hello to<br /><span className="text-gradient">helpful in minutes.</span></h2><p>No complicated setup. Just the right knowledge, a little personality, and you're ready to go.</p><button className="button button-primary" onClick={() => onAuth("signup")}>Build your assistant <ArrowRight size={16} /></button></div>
            <div className="steps"><Step number="01" title="Tell us about your business" text="Add your FAQs, business details and the information your customers ask about most." icon={<FileText />} /><Step number="02" title="Make it yours" text="Choose a name, welcome message and a tone that feels right for your customers." icon={<Settings2 />} /><Step number="03" title="Meet your new teammate" text="Test your assistant, then add it to your website with a simple copy-and-paste snippet." icon={<Rocket />} /></div>
          </div>
        </section>

        <section className="testimonial-section section-pad"><div className="testimonial-card"><div className="quote-mark">“</div><div className="testimonial-copy"><p>“We're a small team, so being able to give every customer a useful answer—even after hours—has changed how we think about support.”</p><div className="testimonial-person"><div className="person-avatar">S</div><div><strong>Anonymous review</strong><span>Illustrative testimonial · Northstar Goods</span></div></div></div><div className="testimonial-metrics"><span>ILLUSTRATIVE SAMPLE</span><strong>2.4<span>×</span></strong><p>more conversations<br />answered after hours</p><div className="metric-rule" /><small>Sample content — not a verified customer result</small></div></div></section>

        <section className="pricing-section section-pad" id="pricing"><div className="section-heading"><span className="eyebrow"><span className="eyebrow-dot" /> PLANS THAT GROW WITH YOU</span><h2>Good support. <span className="text-gradient">Fair price.</span></h2><p>Start small and move up when your business is ready. No surprises.</p></div><div className="pricing-grid">{plans.map((plan) => <div key={plan.name} className={`pricing-card ${plan.popular ? "pricing-popular" : ""}`}>{plan.popular && <div className="popular-label">MOST POPULAR</div>}<div className="plan-name">{plan.name}</div><p>{plan.description}</p><div className="plan-price">{plan.price}<span>/ month</span></div><button className={`button ${plan.popular ? "button-primary" : "button-outline"} plan-button`} onClick={() => onAuth("signup")}>Get started <ArrowRight size={15} /></button><div className="plan-rule" /><span className="plan-includes">INCLUDES</span><ul>{plan.features.map((feature) => <li key={feature}><Check size={15} />{feature}</li>)}</ul></div>)}</div><p className="pricing-note"><LockKeyhole size={13} /> Prices in GBP, billed monthly. Secure Stripe checkout is available after billing is configured.</p></section>

        <section className="faq-section section-pad" id="faq"><div className="faq-layout"><div><span className="eyebrow"><span className="eyebrow-dot" /> GOOD QUESTIONS</span><h2>A few things<br />you might be <span className="text-gradient">wondering.</span></h2><p>Still have a question? <a href="mailto:hello@chatflow.ai">We'd love to hear from you.</a></p></div><div className="faq-list">{faqs.map(([question, answer], i) => <button key={question} className={`faq-item ${faqOpen === i ? "faq-active" : ""}`} onClick={() => setFaqOpen(faqOpen === i ? null : i)}><span className="faq-question">{question}<ChevronDown size={18} /></span>{faqOpen === i && <span className="faq-answer">{answer}</span>}</button>)}</div></div></section>
        <section className="closing-cta"><div className="cta-glow" /><div className="cta-content"><span className="eyebrow"><span className="eyebrow-dot" /> A LITTLE MORE ROOM TO BREATHE</span><h2>Let's make support<br />feel <span>effortless.</span></h2><p>Your next great customer conversation starts here.</p><button className="button button-white button-large" onClick={() => onAuth("signup")}>Get started for free <ArrowRight size={17} /></button><small>No credit card required to explore</small></div><div className="cta-orb"><Sparkles size={48} /></div></section>
      </main>
      <footer className="site-footer"><div className="footer-main"><a href="#" className="logo-link"><Logo /></a><p>Thoughtful AI support, made for<br />the people behind your business.</p><div className="footer-links"><a href="#features">Features</a><a href="#pricing">Pricing</a><a href="#faq">FAQ</a><a href="mailto:hello@chatflow.ai">Contact</a><a href="#privacy">Privacy</a></div></div><div className="footer-bottom"><span>© {new Date().getFullYear()} ChatFlow AI. Made with care.</span><span>Designed for real conversations <MessageCircle size={14} /></span></div></footer>
    </div>
  );
}

function Feature({ icon, tint, title, text, tag }: { icon: React.ReactNode; tint: string; title: string; text: string; tag: string }) {
  return <article className="feature-card"><div className={`feature-icon ${tint}`}>{icon}</div><span className="feature-tag">{tag}</span><h3>{title}</h3><p>{text}</p><a href="#how-it-works">Explore feature <ArrowRight size={14} /></a></article>;
}

function Step({ number, title, text, icon }: { number: string; title: string; text: string; icon: React.ReactNode }) {
  return <div className="step"><div className="step-num">{number}</div><div className="step-content"><span className="step-icon">{icon}</span><h3>{title}</h3><p>{text}</p></div><ChevronRight className="step-arrow" size={18} /></div>;
}

function AuthScreen({ mode, onMode, onBack }: { mode: AuthMode; onMode: (mode: AuthMode) => void; onBack: () => void }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [company, setCompany] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError(""); setMessage("");
    if (!supabase) { setError("Authentication isn't configured yet. Add your Supabase URL and publishable key to .env.local."); return; }
    setBusy(true);
    try {
      if (mode === "signup") {
        const { data, error: authError } = await supabase.auth.signUp({ email, password, options: { data: { company_name: company.trim() || "My business" } } });
        if (authError) throw authError;
        if (!data.session) setMessage("Check your inbox to confirm your email, then come back to log in.");
      } else if (mode === "login") {
        const { error: authError } = await supabase.auth.signInWithPassword({ email, password });
        if (authError) throw authError;
      } else if (mode === "reset") {
        const { error: authError } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/` });
        if (authError) throw authError;
        setMessage("If an account exists for this address, you'll receive a password reset email.");
      } else {
        if (password !== confirmPassword) { setError("The passwords don't match."); setBusy(false); return; }
        const { error: authError } = await supabase.auth.updateUser({ password });
        if (authError) throw authError;
        setMessage("Your password has been updated.");
        setPassword(""); setConfirmPassword("");
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Something went wrong. Please try again.");
    } finally { setBusy(false); }
  }
  const heading = mode === "signup" ? "A better way to support." : mode === "login" ? "Welcome back." : mode === "update" ? "Choose a new password." : "Reset your password.";
  return <div className="auth-page"><div className="auth-left"><a href="#" onClick={(event) => { event.preventDefault(); onBack(); }} className="logo-link"><Logo /></a><div className="auth-art"><div className="auth-art-glow" /><span className="auth-art-chip"><Sparkles size={16} /> Meet your new teammate</span><h2>Good conversations<br />start with <span>good support.</span></h2><p>Build an assistant that knows your business and is always ready to help.</p><div className="auth-art-chat"><span className="mini-avatar"><Sparkles size={12} /></span><span>Hi! What can I help you with today?</span></div><div className="auth-art-chat user"><span>Can I get a hand with my order?</span></div></div><div className="auth-footnote"><ShieldCheck size={14} /> Your business data stays yours.</div></div><div className="auth-right"><button className="auth-back" onClick={onBack}><ArrowLeft size={16} /> Back to {mode === "update" ? "dashboard" : "home"}</button><div className="auth-form-wrap"><span className="eyebrow"><span className="eyebrow-dot" /> CHATFLOW AI</span><h1>{heading}</h1><p className="auth-subtitle">{mode === "signup" ? "Create your account and start building your assistant." : mode === "login" ? "Sign in to pick up where you left off." : mode === "update" ? "Choose a strong password you don't use elsewhere." : "We'll email you a secure link to choose a new one."}</p>
      {(mode === "login" || mode === "signup") && <div className="auth-switch"><button className={mode === "login" ? "selected" : ""} onClick={() => { onMode("login"); setError(""); setMessage(""); }}>Log in</button><button className={mode === "signup" ? "selected" : ""} onClick={() => { onMode("signup"); setError(""); setMessage(""); }}>Create account</button></div>}
      <form className="auth-form" onSubmit={submit}>{mode === "signup" && <label>Business name<span className="input-wrap"><Layers3 size={16} /><input value={company} onChange={(e) => setCompany(e.target.value)} placeholder="e.g. Northstar Goods" autoComplete="organization" /></span></label>}{mode !== "update" && <label>Email address<span className="input-wrap"><span className="input-at">@</span><input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@company.com" autoComplete="email" /></span></label>}{(mode === "login" || mode === "signup" || mode === "update") && <label>Password<span className="input-wrap"><LockKeyhole size={16} /><input type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="At least 8 characters" autoComplete={mode === "login" ? "current-password" : "new-password"} /></span></label>}{mode === "update" && <label>Confirm new password<span className="input-wrap"><LockKeyhole size={16} /><input type="password" required minLength={8} value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} placeholder="Re-enter your new password" autoComplete="new-password" /></span></label>}{mode === "login" && <button type="button" className="forgot-link" onClick={() => { onMode("reset"); setError(""); setMessage(""); }}>Forgot password?</button>}
        {error && <div className="form-alert form-error" role="alert">{error}</div>}{message && <div className="form-alert form-success" role="status"><CheckCircle2 size={16} />{message}</div>}
        <button className="button button-primary auth-submit" disabled={busy}>{busy ? <span className="button-loader" /> : mode === "signup" ? "Create your account" : mode === "login" ? "Log in to ChatFlow" : mode === "update" ? "Update password" : "Send reset link"}<ArrowRight size={16} /></button></form>
      {(mode === "signup" || mode === "update") && <p className="auth-legal">{mode === "signup" ? <>By continuing, you agree to our <a href="#terms">Terms</a> and <a href="#privacy">Privacy Policy</a>.</> : "After saving, you'll return to your dashboard."}</p>}
      {mode === "reset" && <button className="auth-back bottom-back" onClick={() => onMode("login")}><ArrowLeft size={15} /> Back to log in</button>}
    </div><div className="auth-side-note">© {new Date().getFullYear()} ChatFlow AI · Built for better conversations</div></div></div>;
}

function Dashboard({ session, page, onPage, mobileMenu, setMobileMenu, onLogout }: { session: Session; page: Page; onPage: (page: Page) => void; mobileMenu: boolean; setMobileMenu: (open: boolean) => void; onLogout: () => void }) {
  const [business, setBusiness] = useState<Business | null>(null);
  const [chatbots, setChatbots] = useState<Chatbot[]>([]);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [conversationCount, setConversationCount] = useState(0);
  const [messageCount, setMessageCount] = useState(0);
  const [usageCount, setUsageCount] = useState(0);
  const [subscription, setSubscription] = useState<Subscription>({ plan: "starter", status: "inactive", stripe_customer_id: null });
  const [isPlatformAdmin, setIsPlatformAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState("");
  const [search, setSearch] = useState("");
  const [selectedConversation, setSelectedConversation] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);

  async function loadDashboard() {
    if (!supabase) { setLoading(false); return; }
    setLoading(true);
    const { data: profile, error: profileError } = await supabase.from("profiles").select("is_platform_admin").eq("id", session.user.id).maybeSingle();
    if (profileError) setNotice(profileError.message);
    setIsPlatformAdmin(Boolean(profile?.is_platform_admin));
    const { data: businessRow, error: businessError } = await supabase.from("businesses").select("id,name,conversation_retention_days").eq("owner_id", session.user.id).limit(1).maybeSingle();
    if (businessError) { setNotice(businessError.message); setLoading(false); return; }
    if (!businessRow) { setNotice("Your business workspace is being prepared. Refresh in a moment."); setLoading(false); return; }
    const currentBusiness = businessRow as Business;
    setBusiness(currentBusiness);
    const monthStart = new Date();
    monthStart.setUTCDate(1);
    const monthKey = monthStart.toISOString().slice(0, 10);
    const [{ data: bots, error: botError }, { count: convCount, error: convError }, { data: recent, error: recentError }, { count: totalMessages, error: messageError }, { data: usage, error: usageError }, { data: billing, error: billingError }] = await Promise.all([
      supabase.from("chatbots").select("id,name,description,welcome_message,primary_color,is_published,created_at,personality,tone").eq("business_id", currentBusiness.id).order("created_at", { ascending: false }),
      supabase.from("conversations").select("id", { count: "exact", head: true }).eq("business_id", currentBusiness.id).eq("is_test", false),
      supabase.from("conversations").select("id,created_at,status,customer_email,summary").eq("business_id", currentBusiness.id).eq("is_test", false).order("created_at", { ascending: false }).limit(100),
      supabase.from("messages").select("id", { count: "exact", head: true }).eq("business_id", currentBusiness.id).eq("is_test", false),
      supabase.from("monthly_usage").select("messages_used").eq("business_id", currentBusiness.id).eq("month_start", monthKey).maybeSingle(),
      supabase.from("subscriptions").select("plan,status,stripe_customer_id").eq("business_id", currentBusiness.id).maybeSingle(),
    ]);
    if (botError || convError || recentError || messageError || usageError || billingError) setNotice(botError?.message || convError?.message || recentError?.message || messageError?.message || usageError?.message || billingError?.message || "Unable to load dashboard.");
    setChatbots((bots || []) as Chatbot[]);
    setConversations((recent || []) as Conversation[]);
    setConversationCount(convCount || 0);
    setMessageCount(totalMessages || 0);
    setUsageCount((usage as { messages_used: number } | null)?.messages_used || 0);
    if (billing) setSubscription(billing as Subscription);
    setLoading(false);
  }
  useEffect(() => { void loadDashboard(); }, [session.user.id]);
  useEffect(() => { setSelectedConversation(null); }, [page]);

  async function openConversation(conversation: Conversation | null) {
    setSelectedConversation(conversation);
    if (!conversation) { setMessages([]); return; }
    if (!supabase) return;
    const { data, error } = await supabase.from("messages").select("id,role,content,created_at").eq("conversation_id", conversation.id).order("created_at", { ascending: true });
    if (error) setNotice(error.message);
    else setMessages((data || []) as Message[]);
  }

  const navigation: { id: Page; label: string; icon: React.ReactNode }[] = [
    { id: "overview", label: "Overview", icon: <BarChart3 size={18} /> },
    { id: "chatbots", label: "AI assistants", icon: <Bot size={18} /> },
    { id: "conversations", label: "Conversations", icon: <Inbox size={18} /> },
    { id: "settings", label: "Settings & billing", icon: <Settings2 size={18} /> },
  ];
  if (isPlatformAdmin) navigation.push({ id: "admin", label: "Admin console", icon: <ShieldCheck size={18} /> });
  const pageTitle = navigation.find((item) => item.id === page)?.label || "Overview";
  return <div className="dashboard-shell">
    <aside className={`sidebar ${mobileMenu ? "sidebar-open" : ""}`}><a href="#" className="sidebar-logo" onClick={(e) => { e.preventDefault(); onPage("overview"); }}><Logo /></a>
      <div className="workspace-switch"><span className="workspace-avatar">{business?.name?.slice(0, 1).toUpperCase() || "C"}</span><span className="workspace-name"><strong>{business?.name || "Your workspace"}</strong><small>Starter plan</small></span><ChevronDown size={15} /></div>
      <span className="nav-section-label">WORKSPACE</span><nav className="side-nav">{navigation.map((item) => <button key={item.id} className={page === item.id ? "nav-active" : ""} onClick={() => { onPage(item.id); setMobileMenu(false); }}>{item.icon}<span>{item.label}</span>{item.id === "conversations" && conversationCount > 0 && <span className="nav-count">{conversationCount}</span>}</button>)}</nav>
      <div className="sidebar-spacer" /><div className="sidebar-help"><div className="help-icon"><LifeBuoy size={18} /></div><strong>Need a hand?</strong><span>We're here to help you get started.</span><a href="mailto:hello@chatflow.ai">Contact support <ArrowUpRight size={13} /></a></div>
      <button className="user-profile" onClick={onLogout}><span className="profile-avatar">{session.user.email?.slice(0, 1).toUpperCase()}</span><span className="profile-details"><strong>{session.user.user_metadata?.full_name || session.user.email?.split("@")[0]}</strong><small>{session.user.email}</small></span><LogOut size={16} /></button>
    </aside>
    {mobileMenu && <button className="sidebar-scrim" onClick={() => setMobileMenu(false)} aria-label="Close navigation" />}
    <div className="dashboard-main"><header className="dashboard-topbar"><button className="dashboard-menu" onClick={() => setMobileMenu(true)} aria-label="Open navigation"><Menu size={20} /></button><div className="breadcrumbs"><span>Workspace</span><ChevronRight size={14} /><strong>{pageTitle}</strong></div><div className="topbar-right"><span className="topbar-status"><span /> All systems operational</span><button className="icon-button" aria-label="Help"><CircleHelp size={18} /></button><span className="topbar-avatar">{session.user.email?.slice(0, 1).toUpperCase()}</span></div></header>
      <main className="dashboard-content">
        {notice && <div className="dashboard-alert"><span>{notice}</span><button onClick={() => setNotice("")}><X size={16} /></button></div>}
        {page === "overview" && <Overview business={business} chatbots={chatbots} conversations={conversations} conversationCount={conversationCount} messageCount={messageCount} usageCount={usageCount} subscription={subscription} loading={loading} onPage={onPage} onConversation={openConversation} />}
        {page === "chatbots" && <Chatbots business={business} chatbots={chatbots} loading={loading} onChanged={loadDashboard} onNotice={setNotice} />}
        {page === "conversations" && <Conversations businessId={business?.id || ""} search={search} setSearch={setSearch} selected={selectedConversation} messages={messages} onSelect={openConversation} onNotice={setNotice} onRefresh={loadDashboard} />}
        {page === "settings" && <Settings business={business} session={session} subscription={subscription} usageCount={usageCount} onLogout={onLogout} onNotice={setNotice} />}
        {page === "admin" && isPlatformAdmin && <AdminDashboard currentUserId={session.user.id} onNotice={setNotice} />}
      </main>
    </div>
  </div>;
}

function Overview({ business, chatbots, conversations, conversationCount, messageCount, usageCount, subscription, loading, onPage, onConversation }: { business: Business | null; chatbots: Chatbot[]; conversations: Conversation[]; conversationCount: number; messageCount: number; usageCount: number; subscription: Subscription; loading: boolean; onPage: (page: Page) => void; onConversation: (conversation: Conversation) => void }) {
  const activeBots = chatbots.filter((bot) => bot.is_published).length;
  const messageLimit = subscription.plan === "business" ? 10000 : subscription.plan === "pro" ? 2500 : 500;
  return <div className="dashboard-page">  <div className="page-heading-row"><div><span className="dashboard-kicker">{new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long" }).format(new Date()).toUpperCase()}</span><h1>Good to see you{business?.name ? `, ${business.name}` : ""} <span>✦</span></h1><p>Here's what's happening with your customer support.</p></div><button className="button button-primary" onClick={() => onPage("chatbots")}><Plus size={16} /> Create an assistant</button></div>
    <div className="stats-grid">{[
      { label: "Conversations", value: loading ? "—" : conversationCount.toLocaleString(), detail: "All time", icon: <MessageSquare size={18} />, tint: "blue", trend: null },
      { label: "Messages handled", value: loading ? "—" : messageCount.toLocaleString(), detail: "In recent conversations", icon: <Zap size={18} />, tint: "purple", trend: null },
      { label: "Active assistants", value: loading ? "—" : `${activeBots} / ${chatbots.length}`, detail: `${chatbots.length} total created`, icon: <Bot size={18} />, tint: "green", trend: null },
      { label: "Monthly usage", value: loading ? "—" : `${usageCount.toLocaleString()} / ${messageLimit.toLocaleString()}`, detail: `${subscription.plan.toUpperCase()} plan · resets monthly`, icon: <TrendingUp size={18} />, tint: "orange", trend: Math.min(100, usageCount / messageLimit * 100) },
    ].map((stat) => <article className="stat-card" key={stat.label}><div className="stat-card-top"><span>{stat.label}</span><span className={`stat-card-icon ${stat.tint}`}>{stat.icon}</span></div><strong>{stat.value}</strong><div className="stat-card-bottom"><span>{stat.detail}</span>{stat.trend !== null && <span className="usage-progress"><i style={{ width: `${stat.trend}%` }} /></span>}</div></article>)}</div>
    <div className="dashboard-columns"><section className="panel activity-panel"><div className="panel-heading"><div><h2>Recent conversations</h2><p>A look at your latest customer chats.</p></div><button className="panel-link" onClick={() => onPage("conversations")}>View all <ArrowRight size={14} /></button></div>
      {loading ? <div className="panel-empty"><span className="button-loader" /> Loading conversations…</div> : conversations.length === 0 ? <div className="panel-empty"><span className="empty-icon"><MessageCircle size={22} /></span><strong>Your conversations will show up here</strong><span>Publish an assistant to start helping your customers.</span><button className="button button-outline button-small" onClick={() => onPage("chatbots")}>Set up your first assistant <ArrowRight size={14} /></button></div> : <div className="conversation-table">{conversations.slice(0, 5).map((conversation) => <button className="conversation-row" key={conversation.id} onClick={() => { onPage("conversations"); onConversation(conversation); }}><span className="conversation-avatar"><MessageCircle size={16} /></span><span className="conversation-row-info"><strong>{conversation.customer_email || conversation.summary || "Website visitor"}</strong><small>{conversation.summary || "Customer conversation"}</small></span><span className={`conversation-status ${conversation.status === "resolved" ? "resolved" : ""}`}><i />{conversation.status}</span><span className="conversation-date">{formatDate(conversation.created_at)}</span><ChevronRight size={15} /></button>)}</div>}
    </section>
    <section className="panel assistant-panel"><div className="panel-heading"><div><h2>Your assistants</h2><p>Manage your AI teammates.</p></div><button className="icon-button" onClick={() => onPage("chatbots")} aria-label="View assistants"><ArrowUpRight size={17} /></button></div>{chatbots.length === 0 ? <div className="assistant-empty"><span className="assistant-empty-icon"><Bot size={22} /></span><strong>Your first assistant is one click away.</strong><p>Give it a name, add what your customers need to know, and meet your new teammate.</p><button className="button button-primary button-small" onClick={() => onPage("chatbots")}><Plus size={14} /> Create assistant</button></div> : <div className="assistant-list">{chatbots.slice(0, 3).map((bot) => <div className="assistant-row" key={bot.id}><span className="bot-avatar"><Sparkles size={16} /></span><div><strong>{bot.name}</strong><small>{bot.is_published ? "Live on your website" : "Draft · not published"}</small></div><span className={`status-pill ${bot.is_published ? "status-live" : ""}`}><i />{bot.is_published ? "Live" : "Draft"}</span></div>)}</div>}
      <div className="usage-note"><div><span className="usage-note-icon"><Zap size={15} /></span><span><strong>{subscription.plan[0].toUpperCase() + subscription.plan.slice(1)} plan</strong><small>{usageCount.toLocaleString()} of {messageLimit.toLocaleString()} messages used</small></span></div><button onClick={() => onPage("settings")}>Manage plan <ArrowRight size={13} /></button></div>
    </section></div>
    <div className="dashboard-footnote"><ShieldCheck size={15} /> Your workspace is private. Only authorized members can access its customer data.<span>·</span><a href="#privacy">Privacy & data</a></div>
  </div>;
}

function Chatbots({ business, chatbots, loading, onChanged, onNotice }: { business: Business | null; chatbots: Chatbot[]; loading: boolean; onChanged: () => Promise<void>; onNotice: (notice: string) => void }) {
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [welcome, setWelcome] = useState("Hi there! How can I help you today?");
  const [businessInfo, setBusinessInfo] = useState("");
  const [primaryColor, setPrimaryColor] = useState("#4169f5");
  const [personality, setPersonality] = useState("helpful");
  const [tone, setTone] = useState("friendly");
  const [systemPrompt, setSystemPrompt] = useState("");
  const [allowedOriginsText, setAllowedOriginsText] = useState("");
  const [faqRows, setFaqRows] = useState<BotFaq[]>([{ question: "", answer: "" }]);
  const [websiteUrls, setWebsiteUrls] = useState("");
  const [pdfFiles, setPdfFiles] = useState<File[]>([]);
  const [saving, setSaving] = useState(false);
  const [testingId, setTestingId] = useState<string | null>(null);
  const [testQuestion, setTestQuestion] = useState("");
  const [testAnswer, setTestAnswer] = useState("");
  const [copied, setCopied] = useState(false);
  const embedRef = useRef<HTMLDivElement>(null);
  const embedCode = useMemo(() => {
    if (!testingId) return "";
    const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
    const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
    if (!url || !anonKey) return "<!-- Configure VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY before installing the widget. -->";
    const currentBot = chatbots.find((bot) => bot.id === testingId);
    const escapeAttribute = (value: string) => value.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;");
    return `<script src="${window.location.origin}/chatflow-widget.js" data-chatbot-id="${testingId}" data-supabase-url="${escapeAttribute(url)}" data-anon-key="${escapeAttribute(anonKey)}" data-name="${escapeAttribute(currentBot?.name || name || "Customer support")}" data-welcome="${escapeAttribute(currentBot?.welcome_message || welcome)}" data-color="${currentBot?.primary_color || primaryColor}" async></script>`;
  }, [testingId, chatbots, name, welcome, primaryColor]);

  async function createBot(event: FormEvent) {
    event.preventDefault();
    if (!supabase || !business) { onNotice("Supabase isn't configured or your business workspace hasn't loaded."); return; }
    if (!name.trim()) { onNotice("Enter a name for your assistant."); return; }
    if (faqRows.some((item) => Boolean(item.question.trim()) !== Boolean(item.answer.trim()))) { onNotice("Complete both the question and answer for each FAQ, or leave both blank."); return; }
    const urls = websiteUrls.split(/\r?\n/).map((value) => value.trim()).filter(Boolean);
    const invalidUrl = urls.find((value) => {
      try { const parsed = new URL(value); return !["https:", "http:"].includes(parsed.protocol) || Boolean(parsed.username || parsed.password); }
      catch { return true; }
    });
    if (invalidUrl) { onNotice(`Enter a valid public website URL (http or https): ${invalidUrl}`); return; }
    const allowedOrigins = allowedOriginsText.split(/[,\r\n]/).map((value) => value.trim()).filter(Boolean);
    const invalidOrigin = allowedOrigins.find((value) => {
      try { const parsed = new URL(value); return !["https:", "http:"].includes(parsed.protocol) || Boolean(parsed.username || parsed.password) || parsed.origin !== value.replace(/\/$/, ""); }
      catch { return true; }
    });
    if (invalidOrigin) { onNotice(`Enter an origin only, without a path (for example https://www.example.com): ${invalidOrigin}`); return; }
    if (pdfFiles.some((file) => !file.name.toLowerCase().endsWith(".pdf") || file.size > 20 * 1024 * 1024)) {
      onNotice("Knowledge uploads must be PDF files no larger than 20 MB each."); return;
    }
    setSaving(true);
    const { data, error } = await supabase.from("chatbots").insert({ business_id: business.id, name: name.trim(), description: description.trim(), welcome_message: welcome.trim(), business_information: businessInfo.trim(), system_prompt: systemPrompt.trim(), personality, tone, primary_color: primaryColor, allowed_origins: allowedOrigins, is_published: false }).select("id").single();
    if (error) onNotice(error.message.includes("chatbot_plan_limit_reached") ? "Your plan's assistant limit has been reached. Upgrade your plan to create another assistant." : error.message);
    else {
      const failures: string[] = [];
      const faqEntries = faqRows.filter((item) => item.question.trim() && item.answer.trim()).map((item) => ({ business_id: business.id, chatbot_id: data.id, question: item.question.trim(), answer: item.answer.trim() }));
      if (faqEntries.length) {
        const { error: faqError } = await supabase.from("faqs").insert(faqEntries);
        if (faqError) failures.push(`FAQs: ${faqError.message}`);
      }
      for (const [index, url] of urls.entries()) {
        const { error: urlError } = await supabase.from("knowledge_sources").insert({ business_id: business.id, chatbot_id: data.id, source_type: "website", title: new URL(url).hostname, source_url: url, status: "pending" });
        if (urlError) failures.push(`Website URL ${index + 1}: ${urlError.message}`);
      }
      for (const [index, file] of pdfFiles.entries()) {
        const safeFilename = file.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(-100);
        const storagePath = `${business.id}/${data.id}/${crypto.randomUUID()}-${safeFilename}`;
        const { error: uploadError } = await supabase.storage.from("chatflow-knowledge").upload(storagePath, file, { contentType: "application/pdf", upsert: false });
        if (uploadError) { failures.push(`PDF ${file.name}: ${uploadError.message}`); continue; }
        const { error: sourceError } = await supabase.from("knowledge_sources").insert({ business_id: business.id, chatbot_id: data.id, source_type: "pdf", title: file.name, storage_path: storagePath, status: "pending" });
        if (sourceError) failures.push(`PDF record ${index + 1}: ${sourceError.message}`);
      }
      const pendingNotice = urls.length || pdfFiles.length ? " Website URLs and PDFs are stored as pending; document extraction and website indexing are not yet deployed." : "";
      onNotice(failures.length ? `Assistant created, but some resources could not be saved: ${failures.join(" · ")}` : `Assistant created with ${faqEntries.length} FAQ${faqEntries.length === 1 ? "" : "s"}.${pendingNotice}`);
      setName(""); setDescription(""); setBusinessInfo(""); setWebsiteUrls(""); setAllowedOriginsText(""); setSystemPrompt(""); setPersonality("helpful"); setTone("friendly"); setFaqRows([{ question: "", answer: "" }]); setPdfFiles([]); setCreating(false); setTestingId(data.id); await onChanged();
    }
    setSaving(false);
  }
  async function togglePublished(bot: Chatbot) {
    if (!supabase) return;
    const { error } = await supabase.from("chatbots").update({ is_published: !bot.is_published }).eq("id", bot.id);
    if (error) onNotice(error.message); else { onNotice(bot.is_published ? "Assistant unpublished." : "Assistant published. Add the embed snippet to your website to make it available."); await onChanged(); }
  }
  async function testBot(event: FormEvent) {
    event.preventDefault();
    if (!supabase || !testingId || !testQuestion.trim()) return;
    setTestAnswer("");
    const { data, error } = await supabase.functions.invoke("chat", { body: { chatbotId: testingId, message: testQuestion.trim(), testMode: true } });
    if (error) { setTestAnswer("Chat is not connected yet. Deploy the chat Edge Function and configure OPENAI_API_KEY to test live responses."); return; }
    setTestAnswer(data?.reply || "The assistant returned an empty response.");
  }
  async function copyEmbed() {
    try { await navigator.clipboard.writeText(embedCode); setCopied(true); window.setTimeout(() => setCopied(false), 1800); }
    catch { onNotice("Couldn't access the clipboard. Select and copy the embed code manually."); }
  }
  return <div className="dashboard-page"><div className="page-heading-row"><div><span className="dashboard-kicker">YOUR AI TEAMMATES</span><h1>AI assistants <span>✦</span></h1><p>Create, customize, and publish helpful assistants for your website.</p></div><button className="button button-primary" onClick={() => setCreating(true)}><Plus size={16} /> New assistant</button></div>
    {loading ? <div className="panel-empty"><span className="button-loader" /> Loading assistants…</div> : chatbots.length === 0 ? <div className="panel empty-state"><span className="empty-icon"><Bot size={26} /></span><h2>Your first assistant is ready to meet you.</h2><p>Give it a name, tell it about your business, and help your customers find the right answers.</p><button className="button button-primary" onClick={() => setCreating(true)}><Plus size={16} /> Create your first assistant</button></div> : <div className="bots-grid">    {chatbots.map((bot) => <article className="bot-card" key={bot.id}><div className="bot-card-top"><span className="bot-card-icon" style={{ background: `${bot.primary_color}14`, color: bot.primary_color }}><Sparkles size={19} /></span><span className={`status-pill ${bot.is_published ? "status-live" : ""}`}><i />{bot.is_published ? "Live" : "Draft"}</span><button className="icon-button" aria-label="Assistant actions"><MoreHorizontal size={18} /></button></div><h2>{bot.name}</h2><p>{bot.description || "Your AI customer support assistant."}</p><span className="bot-card-date">Created {formatDate(bot.created_at)}</span><div className="bot-card-actions"><button className="button button-outline button-small" onClick={() => { setTestingId(bot.id); setTestAnswer(""); }}>Test assistant <ArrowUpRight size={14} /></button><button className={`button button-small ${bot.is_published ? "button-published" : "button-primary"}`} onClick={() => togglePublished(bot)}>{bot.is_published ? "Unpublish" : "Publish"}</button></div></article>)}
      <button className="new-bot-card" onClick={() => setCreating(true)}><span><Plus size={22} /></span><strong>Create another assistant</strong><small>Give your customers a little more help.</small></button>
    </div>}
    {creating && (
      <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setCreating(false); }}>
        <section className="modal-card" role="dialog" aria-modal="true" aria-labelledby="create-bot-title">
          <div className="modal-heading"><div><span className="dashboard-kicker">A NEW TEAMMATE</span><h2 id="create-bot-title">Create an assistant</h2></div><button className="icon-button" onClick={() => setCreating(false)} aria-label="Close"><X size={19} /></button></div>
          <p className="modal-intro">Add the essentials now. PDF and website sources are saved privately but aren't indexed until ingestion is configured.</p>
          <form className="builder-form" onSubmit={createBot}>
            <label>Assistant name<input required maxLength={60} value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Alex from Northstar" /></label>
            <label>What does this assistant help with?<input maxLength={160} value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Customer support, order questions..." /></label>
            <label>Business information<textarea maxLength={5000} rows={4} value={businessInfo} onChange={(event) => setBusinessInfo(event.target.value)} placeholder="Describe your business, opening hours, contact details, and key policies..." /></label>
            <div className="builder-subsection">
              <div className="builder-subheading"><strong>Frequently asked questions</strong><span>Optional · Used as answer sources</span></div>
              {faqRows.map((faq, index) => <div className="faq-editor-row" key={index}>
                <input maxLength={1000} aria-label={`FAQ ${index + 1} question`} value={faq.question} onChange={(event) => setFaqRows((rows) => rows.map((row, rowIndex) => rowIndex === index ? { ...row, question: event.target.value } : row))} placeholder="Customer question" />
                <textarea maxLength={5000} rows={2} aria-label={`FAQ ${index + 1} answer`} value={faq.answer} onChange={(event) => setFaqRows((rows) => rows.map((row, rowIndex) => rowIndex === index ? { ...row, answer: event.target.value } : row))} placeholder="Your approved answer" />
                {faqRows.length > 1 && <button type="button" className="faq-remove" onClick={() => setFaqRows((rows) => rows.filter((_, rowIndex) => rowIndex !== index))} aria-label="Remove FAQ"><X size={14} /></button>}
              </div>)}
              <button type="button" className="add-faq" onClick={() => setFaqRows((rows) => [...rows, { question: "", answer: "" }])}><Plus size={13} /> Add another FAQ</button>
            </div>
            <div className="builder-two-col">
              <label>Assistant personality<select value={personality} onChange={(event) => setPersonality(event.target.value)}><option value="helpful">Helpful guide</option><option value="expert">Product expert</option><option value="concierge">Warm concierge</option></select></label>
              <label>Response tone<select value={tone} onChange={(event) => setTone(event.target.value)}><option value="friendly">Friendly</option><option value="professional">Professional</option><option value="casual">Casual</option><option value="concise">Concise</option></select></label>
            </div>
            <label>Additional instructions<textarea maxLength={4000} rows={2} value={systemPrompt} onChange={(event) => setSystemPrompt(event.target.value)} placeholder="How should the assistant handle unusual requests or human handoffs?" /></label>
            <label>Website URLs<textarea rows={2} value={websiteUrls} onChange={(event) => setWebsiteUrls(event.target.value)} placeholder={"https://example.com/help\nOne URL per line"} /><span className="field-note">Saved for setup; website fetching and indexing aren't configured yet.</span></label>
            <label>PDF knowledge files<input type="file" accept="application/pdf,.pdf" multiple onChange={(event) => setPdfFiles(Array.from(event.target.files || []))} /><span className="field-note">Private uploads, max 20 MB per PDF. Text extraction isn't configured yet.</span></label>
            <label>Allowed website origins<textarea rows={2} value={allowedOriginsText} onChange={(event) => setAllowedOriginsText(event.target.value)} placeholder={"https://www.example.com\nhttp://localhost:5173"} /><span className="field-note">Exact origins only; an empty list allows all website origins. Add your preview origin to test.</span></label>
            <div className="builder-two-col"><label>Welcome message<input maxLength={240} value={welcome} onChange={(event) => setWelcome(event.target.value)} /></label><label>Brand color<span className="color-control"><input type="color" value={primaryColor} onChange={(event) => setPrimaryColor(event.target.value)} /><span>{primaryColor.toUpperCase()}</span></span></label></div>
            <div className="modal-actions"><button type="button" className="button button-outline" onClick={() => setCreating(false)}>Cancel</button><button className="button button-primary" disabled={saving}>{saving ? <span className="button-loader" /> : <><Plus size={15} /> Create assistant</>}</button></div>
          </form>
        </section>
      </div>
    )}
    {testingId && <div className="modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) setTestingId(null); }}><section className="modal-card test-modal" role="dialog" aria-modal="true" aria-labelledby="test-title"><div className="modal-heading"><div><span className="dashboard-kicker">PREVIEW & PUBLISH</span><h2 id="test-title">Test your assistant</h2></div><button className="icon-button" onClick={() => setTestingId(null)} aria-label="Close"><X size={19} /></button></div><div className="test-notice"><Sparkles size={16} /><span>Your assistant should answer from its business information and say when it doesn't know. Live responses require the deployed chat function and an OPENAI_API_KEY secret.</span></div><form className="test-question" onSubmit={testBot}><input value={testQuestion} onChange={(e) => setTestQuestion(e.target.value)} placeholder="Ask a question to test the assistant..." /><button className="button button-primary button-small" disabled={!testQuestion.trim()}><Send size={14} /> Ask</button></form>{testAnswer && <div className="test-answer"><span className="mini-avatar"><Sparkles size={12} /></span><p>{testAnswer}</p></div>}<div className="embed-block" ref={embedRef}><div className="embed-title"><Code2 size={16} /><strong>Website installation</strong></div><p>Copy this snippet into your website's HTML, just before the closing <code>&lt;/body&gt;</code> tag.</p><pre>{embedCode}</pre><button className="button button-outline button-small" onClick={copyEmbed}>{copied ? <><Check size={14} /> Copied</> : <><Code2 size={14} /> Copy embed code</>}</button><p className="muted-small">The widget calls your configured Supabase chat function. Add the website origin to the assistant's allowed origins for CORS.</p></div></section></div>}
  </div>;
}

function Conversations({ businessId, search, setSearch, selected, messages, onSelect, onNotice, onRefresh }: { businessId: string; search: string; setSearch: (value: string) => void; selected: Conversation | null; messages: Message[]; onSelect: (conversation: Conversation | null) => void; onNotice: (notice: string) => void; onRefresh: () => Promise<void> }) {
  const [items, setItems] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(true);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [exporting, setExporting] = useState(false);
  const pageSize = 50;
  const normalizedSearch = search.trim().slice(0, 100).replace(/[^\p{L}\p{N}@.+\-\s]/gu, "");
  useEffect(() => { setPage(0); }, [businessId, normalizedSearch]);
  useEffect(() => {
    let active = true;
    async function loadPage() {
      if (!supabase || !businessId) { setItems([]); setTotal(0); setLoading(false); return; }
      setLoading(true);
      let query = supabase.from("conversations").select("id,created_at,status,customer_email,summary", { count: "exact" }).eq("business_id", businessId).eq("is_test", false);
      if (normalizedSearch) query = query.or(`customer_email.ilike.%${normalizedSearch}%,summary.ilike.%${normalizedSearch}%`);
      const { data, error, count } = await query.order("created_at", { ascending: false }).range(page * pageSize, page * pageSize + pageSize - 1);
      if (!active) return;
      if (error) onNotice(`Could not load conversations: ${error.message}`);
      setItems((data || []) as Conversation[]);
      setTotal(count || 0);
      setLoading(false);
    }
    void loadPage();
    return () => { active = false; };
  }, [businessId, normalizedSearch, page, onNotice]);

  async function resolve(conversation: Conversation) {
    if (!supabase) return;
    const { error } = await supabase.from("conversations").update({ status: "resolved" }).eq("id", conversation.id);
    if (error) onNotice(error.message);
    else {
      setItems((previous) => previous.map((item) => item.id === conversation.id ? { ...item, status: "resolved" } : item));
      onSelect({ ...conversation, status: "resolved" });
      onNotice("Conversation marked resolved.");
      await onRefresh();
    }
  }
  async function exportConversations() {
    if (!supabase || !businessId || exporting) return;
    setExporting(true);
    const headers = ["id", "created_at", "status", "customer_email", "summary"];
    const records: Conversation[] = [];
    for (let offset = 0; offset < 100000; offset += 1000) {
      let query = supabase.from("conversations").select("id,created_at,status,customer_email,summary").eq("business_id", businessId).eq("is_test", false);
      if (normalizedSearch) query = query.or(`customer_email.ilike.%${normalizedSearch}%,summary.ilike.%${normalizedSearch}%`);
      const { data, error } = await query.order("created_at", { ascending: false }).range(offset, offset + 999);
      if (error) {
        onNotice(`Could not export conversations: ${error.message}`);
        setExporting(false);
        return;
      }
      records.push(...((data || []) as Conversation[]));
      if (!data || data.length < 1000) break;
      if (offset >= 99000) onNotice("Export reached the 100,000-conversation safety limit.");
    }
    if (!records.length) { setExporting(false); return; }
    const csv = [headers.join(","), ...records.map((item) => headers.map((header) => `"${String(item[header as keyof Conversation] ?? "").replaceAll('"', '""')}"`).join(","))].join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a"); link.href = url; link.download = "chatflow-conversations.csv"; link.click(); window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setExporting(false);
  }
  return <div className="dashboard-page"><div className="page-heading-row"><div><span className="dashboard-kicker">THE CUSTOMER INBOX</span><h1>Conversations <span>✦</span></h1><p>Search, review and resolve customer conversations.</p></div><button className="button button-outline" onClick={() => void exportConversations()} disabled={!total || exporting}>{exporting ? <span className="button-loader" /> : <ArrowDown size={15} />} Export CSV</button></div><div className={`inbox-layout ${selected ? "inbox-selected" : ""}`}><section className="panel inbox-list"><div className="inbox-toolbar"><div className="search-field"><Search size={16} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search email or conversation..." /></div><span>{total.toLocaleString()} total</span></div>{loading ? <div className="panel-empty"><span className="button-loader" /> Loading…</div> : items.length ? <>{items.map((conversation) => <button className={`inbox-row ${selected?.id === conversation.id ? "inbox-row-active" : ""}`} key={conversation.id} onClick={() => onSelect(conversation)}><span className="conversation-avatar"><MessageCircle size={16} /></span><span className="inbox-row-copy"><strong>{conversation.customer_email || "Website visitor"}</strong><small>{conversation.summary || "No summary available"}</small><span><i className={`inbox-status-dot ${conversation.status}`} />{conversation.status} · {formatDate(conversation.created_at)}</span></span></button>)}<div className="inbox-pagination"><button className="button button-outline button-small" disabled={page === 0} onClick={() => setPage((value) => Math.max(0, value - 1))}>Previous</button><span>Page {page + 1} of {Math.max(1, Math.ceil(total / pageSize))}</span><button className="button button-outline button-small" disabled={(page + 1) * pageSize >= total} onClick={() => setPage((value) => value + 1)}>Next</button></div></> : <div className="inbox-empty"><Inbox size={22} /><strong>No conversations found</strong><span>Try a different search or wait for a customer to get in touch.</span></div>}</section>
    <section className="panel conversation-detail">{selected ? <><div className="detail-header"><button className="back-to-inbox" onClick={() => onSelect(null)}><ArrowLeft size={15} /> Inbox</button><div><strong>{selected.customer_email || "Website visitor"}</strong><span>{formatDate(selected.created_at)}</span></div>{selected.status !== "resolved" && <button className="button button-outline button-small" onClick={() => void resolve(selected)}><Check size={14} /> Resolve</button>}</div><div className="detail-messages">{messages.length ? messages.map((message) => <div key={message.id} className={`detail-message ${message.role === "user" ? "detail-user" : ""}`}><span>{message.role === "assistant" ? <Sparkles size={13} /> : <Users size={13} />}</span><div><small>{message.role === "assistant" ? "Assistant" : "Customer"} · {formatDate(message.created_at)}</small><p>{message.content}</p></div></div>) : <div className="panel-empty">No messages recorded for this conversation.</div>}</div><div className="detail-footer"><ShieldCheck size={14} /> Customer messages are private to your workspace.</div></> : <div className="panel-empty detail-placeholder"><span className="empty-icon"><MessageSquare size={22} /></span><strong>Select a conversation</strong><span>Choose a customer conversation to read the full message history.</span></div>}</section>
  </div></div>;
}

type AdminBusiness = { id: string; name: string; owner_id: string; created_at: string };
type AdminProfile = { id: string; full_name: string | null; suspended_at: string | null };
type AdminSubscription = { business_id: string; plan: Subscription["plan"]; status: string };

function AdminDashboard({ currentUserId, onNotice }: { currentUserId: string; onNotice: (notice: string) => void }) {
  const [accounts, setAccounts] = useState<AdminBusiness[]>([]);
  const [profiles, setProfiles] = useState<AdminProfile[]>([]);
  const [subscriptions, setSubscriptions] = useState<AdminSubscription[]>([]);
  const [usage, setUsage] = useState<Record<string, number>>({});
  const [conversationCount, setConversationCount] = useState(0);
  const [messageCount, setMessageCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busyOwner, setBusyOwner] = useState<string | null>(null);

  async function loadAdminData() {
    if (!supabase) { setLoading(false); return; }
    setLoading(true);
    const [{ data: businesses, error: businessesError }, { count: conversations }, { count: messages }] = await Promise.all([
      supabase.from("businesses").select("id,name,owner_id,created_at").order("created_at", { ascending: false }).limit(200),
      supabase.from("conversations").select("id", { count: "exact", head: true }).eq("is_test", false),
      supabase.from("messages").select("id", { count: "exact", head: true }).eq("is_test", false),
    ]);
    if (businessesError) {
      onNotice(`Admin data unavailable: ${businessesError.message}`);
      setLoading(false);
      return;
    }
    const rows = (businesses || []) as AdminBusiness[];
    setAccounts(rows);
    setConversationCount(conversations || 0);
    setMessageCount(messages || 0);
    if (rows.length) {
      const ownerIds = [...new Set(rows.map((row) => row.owner_id))];
      const businessIds = rows.map((row) => row.id);
      const monthStart = new Date();
      monthStart.setUTCDate(1);
      const monthKey = monthStart.toISOString().slice(0, 10);
      const [{ data: ownerProfiles, error: profilesError }, { data: billing, error: billingError }, { data: monthlyUsage, error: usageError }] = await Promise.all([
        supabase.from("profiles").select("id,full_name,suspended_at").in("id", ownerIds),
        supabase.from("subscriptions").select("business_id,plan,status").in("business_id", businessIds),
        supabase.from("monthly_usage").select("business_id,messages_used").in("business_id", businessIds).eq("month_start", monthKey),
      ]);
      if (profilesError || billingError || usageError) onNotice(profilesError?.message || billingError?.message || usageError?.message || "Unable to load platform details.");
      setProfiles((ownerProfiles || []) as AdminProfile[]);
      setSubscriptions((billing || []) as AdminSubscription[]);
      setUsage(Object.fromEntries((monthlyUsage || []).map((row) => [row.business_id, row.messages_used])));
    }
    setLoading(false);
  }
  useEffect(() => { void loadAdminData(); }, []);

  async function toggleSuspension(profile: AdminProfile) {
    if (!supabase || profile.id === currentUserId) return;
    const action = profile.suspended_at ? "unsuspend" : "suspend";
    if (!window.confirm(`${action === "suspend" ? "Suspend" : "Restore"} this account? A suspended owner loses access to all business workspaces.`)) return;
    setBusyOwner(profile.id);
    const { error } = await supabase.from("profiles").update({ suspended_at: action === "suspend" ? new Date().toISOString() : null }).eq("id", profile.id);
    if (error) onNotice(`Could not ${action} account: ${error.message}`);
    else {
      setProfiles((previous) => previous.map((entry) => entry.id === profile.id ? { ...entry, suspended_at: action === "suspend" ? new Date().toISOString() : null } : entry));
      onNotice(`Account ${action === "suspend" ? "suspended" : "restored"}.`);
    }
    setBusyOwner(null);
  }

  const activeSubscriptions = subscriptions.filter((item) => item.status === "active" || item.status === "trialing");
  const monthlyRevenue = activeSubscriptions.reduce((total, item) => total + (item.plan === "business" ? 99 : item.plan === "pro" ? 49 : 19), 0);
  return <div className="dashboard-page"><div className="page-heading-row"><div><span className="dashboard-kicker">RESTRICTED · PLATFORM ADMINISTRATORS ONLY</span><h1>Admin console <span>✦</span></h1><p>Monitor account activity, subscriptions, and usage. Revenue is estimated from active plan prices.</p></div><button className="button button-outline button-small" onClick={() => void loadAdminData()}><TrendingUp size={14} /> Refresh</button></div>
    <div className="stats-grid admin-stats">{[
      { label: "Registered businesses", value: loading ? "—" : accounts.length.toLocaleString(), icon: <Users size={17} />, tint: "blue" },
      { label: "Active subscriptions", value: loading ? "—" : activeSubscriptions.length.toLocaleString(), icon: <CreditCard size={17} />, tint: "green" },
      { label: "Estimated monthly revenue", value: loading ? "—" : `£${monthlyRevenue.toLocaleString()}`, icon: <TrendingUp size={17} />, tint: "purple" },
      { label: "Platform conversations", value: loading ? "—" : conversationCount.toLocaleString(), icon: <MessageSquare size={17} />, tint: "orange" },
    ].map((stat) => <article className="stat-card" key={stat.label}><div className="stat-card-top"><span>{stat.label}</span><span className={`stat-card-icon ${stat.tint}`}>{stat.icon}</span></div><strong>{stat.value}</strong><div className="stat-card-bottom"><span>Platform-wide total</span></div></article>)}</div>
    <section className="panel admin-panel"><div className="panel-heading"><div><h2>Registered businesses</h2><p>{loading ? "Loading accounts…" : `${accounts.length} most recently created workspaces`}</p></div><span className="admin-activity-total">{messageCount.toLocaleString()} total messages</span></div>
      {loading ? <div className="panel-empty"><span className="button-loader" /> Loading platform data…</div> : accounts.length === 0 ? <div className="panel-empty">No businesses are registered yet.</div> : <div className="admin-account-list">{accounts.map((account) => {
        const owner = profiles.find((profile) => profile.id === account.owner_id);
        const sub = subscriptions.find((item) => item.business_id === account.id);
        const planName = sub?.plan || "starter";
        const msgLimit = planName === "business" ? 10000 : planName === "pro" ? 2500 : 500;
        const isCurrentAdmin = account.owner_id === currentUserId;
        return <article className="admin-account-row" key={account.id}><div className="admin-account-brand">{account.name.slice(0, 1).toUpperCase()}</div><div className="admin-account-name"><strong>{account.name}</strong><span>{owner?.full_name || `Owner ${account.owner_id.slice(0, 8)}`} · Joined {formatDate(account.created_at)}</span></div><span className={`admin-plan-tag ${sub?.status === "active" ? "status-live" : ""}`}>{planName} · {sub?.status || "inactive"}</span><span className="admin-account-usage">{(usage[account.id] || 0).toLocaleString()} / {msgLimit.toLocaleString()} msgs</span><button className={`button button-small ${owner?.suspended_at ? "button-published" : "button-outline logout-button"}`} disabled={!owner || isCurrentAdmin || busyOwner === owner?.id} onClick={() => owner && void toggleSuspension(owner)}>{busyOwner === owner?.id ? <span className="button-loader" /> : owner?.suspended_at ? "Restore" : isCurrentAdmin ? "You" : "Suspend"}</button></article>;
      })}</div>}
    </section>
    <div className="admin-notice"><ShieldCheck size={15} /> Admin access is controlled by the server-side profile role. Stripe revenue is an estimate based on active plan prices, not a financial ledger.</div>
  </div>;
}

function Settings({ business, session, subscription, usageCount, onLogout, onNotice }: { business: Business | null; session: Session; subscription: Subscription; usageCount: number; onLogout: () => void; onNotice: (notice: string) => void }) {
  const [choosePlan, setChoosePlan] = useState(false);
  const [billingBusy, setBillingBusy] = useState<string | null>(null);
  const [billingError, setBillingError] = useState("");
  const [retentionDays, setRetentionDays] = useState(business?.conversation_retention_days || 365);
  const limits = { starter: 500, pro: 2500, business: 10000 };
  const plan = plans.find((item) => item.name.toLowerCase() === subscription.plan) || plans[0];
  const messageLimit = limits[subscription.plan];
  useEffect(() => { setRetentionDays(business?.conversation_retention_days || 365); }, [business?.id, business?.conversation_retention_days]);
  async function saveRetention(value: number) {
    if (!supabase || !business) return;
    setRetentionDays(value);
    const { error } = await supabase.from("businesses").update({ conversation_retention_days: value }).eq("id", business.id);
    if (error) {
      setRetentionDays(business.conversation_retention_days || 365);
      onNotice(`Could not update conversation retention: ${error.message}`);
    } else onNotice(`Conversation retention set to ${value} days. Expired conversations are removed by the scheduled cleanup job.`);
  }
  async function billingAction(action: "checkout" | "portal", selectedPlan?: string) {
    if (!supabase || !business) { setBillingError("Your Supabase workspace is not available."); return; }
    setBillingBusy(selectedPlan || action);
    setBillingError("");
    const { data, error } = await supabase.functions.invoke("billing", { body: { action, businessId: business.id, ...(selectedPlan ? { plan: selectedPlan } : {}) } });
    if (error || typeof data?.url !== "string") {
      setBillingError(data?.error || error?.message || "Billing is not available. Check the Edge Function setup.");
      setBillingBusy(null);
      return;
    }
    try {
      const target = new URL(data.url);
      if (target.protocol !== "https:" || !["checkout.stripe.com", "billing.stripe.com"].includes(target.hostname)) throw new Error("The payment provider returned an unsafe redirect.");
      window.location.assign(target.toString());
    } catch (caught) {
      setBillingError(caught instanceof Error ? caught.message : "The payment provider returned an invalid URL.");
      setBillingBusy(null);
    }
  }
  return <div className="dashboard-page"><div className="page-heading-row"><div><span className="dashboard-kicker">YOUR ACCOUNT</span><h1>Settings & billing <span>✦</span></h1><p>Manage your workspace, account, and subscription.</p></div></div>
    <div className="settings-grid">
      <section className="panel settings-card"><div className="settings-card-heading"><span className="settings-icon"><Layers3 size={18} /></span><div><h2>Business workspace</h2><p>Your organization details.</p></div></div><label className="settings-field">Business name<input value={business?.name || "Loading..."} readOnly /></label><label className="settings-field">Account owner<input value={session.user.email || ""} readOnly /></label><p className="settings-helper"><LockKeyhole size={14} /> Workspace information is securely associated with your account.</p></section>
      <section className="panel settings-card"><div className="settings-card-heading"><span className="settings-icon purple"><CreditCard size={18} /></span><div><h2>Subscription</h2><p>Your current plan and message usage.</p></div></div>
        <div className="current-plan"><div><span className="plan-badge">{plan.name.toUpperCase()}</span><strong>{plan.price} <small>/ month</small></strong></div><span className={`plan-status ${subscription.status === "active" || subscription.status === "trialing" ? "subscription-active" : ""}`}><i />{subscription.status === "active" ? "Active" : subscription.status === "trialing" ? "Trial" : subscription.status === "past_due" ? "Payment due" : "Not subscribed"}</span></div>
        <div className="billing-usage"><div><span>AI messages</span><strong>{usageCount.toLocaleString()} / {messageLimit.toLocaleString()}</strong></div><div className="billing-progress"><i style={{ width: `${Math.min(100, usageCount / messageLimit * 100)}%` }} /></div><small>Usage is enforced by the secure chat backend and resets monthly.</small></div>
        <div className="billing-actions"><button className="button button-primary button-small" onClick={() => subscription.stripe_customer_id ? billingAction("portal") : setChoosePlan(true)} disabled={billingBusy !== null}>{billingBusy ? <span className="button-loader" /> : <>{subscription.stripe_customer_id ? "Manage billing" : "Choose a plan"} <ArrowRight size={14} /></>}</button>{subscription.stripe_customer_id && <button className="button button-outline button-small" onClick={() => setChoosePlan(true)}>Upgrade plan</button>}</div>
        {billingError && <p className="billing-error" role="alert">{billingError}</p>}
      </section>
      <section className="panel settings-card account-danger"><div className="settings-card-heading"><span className="settings-icon orange"><LockKeyhole size={18} /></span><div><h2>Account security</h2><p>Keep your account safe.</p></div></div><p className="security-copy">You are signed in as <strong>{session.user.email}</strong>. To end your current session on this device, log out below.</p><button className="button button-outline logout-button" onClick={onLogout}><LogOut size={15} /> Log out</button></section>
      <section className="panel settings-card"><div className="settings-card-heading"><span className="settings-icon mint"><ShieldCheck size={18} /></span><div><h2>Privacy & data</h2><p>Private customer conversations and retention controls.</p></div></div><label className="settings-field">Conversation retention<select value={retentionDays} onChange={(event) => void saveRetention(Number(event.target.value))}><option value={30}>30 days</option><option value={90}>90 days</option><option value={180}>180 days</option><option value={365}>365 days</option></select></label><p className="privacy-copy">Expired conversations, messages, and linked enquiries are deleted together. Enable the daily Supabase cleanup schedule described in the setup guide for this retention setting to take effect. You remain responsible for your privacy notices and other UK GDPR obligations.</p><a className="panel-link" href="mailto:privacy@chatflow.ai">Contact privacy support <ExternalLink size={14} /></a></section>
    </div>
    {choosePlan && <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setChoosePlan(false); }}><section className="modal-card plan-modal" role="dialog" aria-modal="true" aria-labelledby="plan-modal-title"><div className="modal-heading"><div><span className="dashboard-kicker">SIMPLE, MONTHLY PRICING</span><h2 id="plan-modal-title">Choose your plan</h2></div><button className="icon-button" onClick={() => setChoosePlan(false)} aria-label="Close"><X size={19} /></button></div><p className="modal-intro">Checkout is securely hosted by Stripe. Change or cancel later from your billing portal.</p><div className="plan-choice-grid">{plans.map((item) => { const active = ["active", "trialing", "past_due"].includes(subscription.status); const planKey = item.name.toLowerCase(); return <article className={`plan-choice ${planKey === subscription.plan ? "plan-choice-current" : ""}`} key={item.name}><strong>{item.name}</strong><span>{item.price}<small> / mo</small></span><ul>{item.features.map((feature) => <li key={feature}><Check size={13} />{feature}</li>)}</ul><button className={`button button-small ${planKey === subscription.plan ? "button-outline" : "button-primary"}`} disabled={billingBusy !== null || active && !subscription.stripe_customer_id || planKey === subscription.plan && active} onClick={() => active && subscription.stripe_customer_id ? billingAction("portal") : billingAction("checkout", planKey)}>{billingBusy === planKey || billingBusy === "portal" ? <span className="button-loader" /> : planKey === subscription.plan && active ? "Current plan" : active ? "Manage in billing portal" : "Continue to checkout"}</button></article>; })}</div>{billingError && <p className="billing-error" role="alert">{billingError}</p>}<p className="muted-small">Plan changes and cancellation are managed in Stripe's billing portal.</p></section></div>}
  </div>;
}

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Unknown date";
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(date);
}
