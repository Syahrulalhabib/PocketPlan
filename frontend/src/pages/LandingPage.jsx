import { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useTheme } from '../providers/ThemeProvider.jsx';
import {
  SunIcon,
  MoonIcon,
  WalletIcon,
  TargetIcon,
  FileTextIcon,
  AwardIcon,
  TelegramIcon
} from '../components/Icons.jsx';
import FloatingMascot, { PockySvg } from '../components/FloatingMascot.jsx';
import { KoinySvg } from '../components/LuckyCoinMascot.jsx';
import { IncomeMascot, ExpenseMascot } from '../components/StatCardMascots.jsx';
import pocketLogo from '../assets/pocket-logo.svg';

const botUsername = import.meta.env.VITE_TELEGRAM_BOT_USERNAME || 'yourpocketplan_bot';
const telegramUrl = `https://t.me/${botUsername}`;

// Uniform stroke icons (1.75px) matching existing Icons.jsx language
const LinkIcon = ({ size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
    <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
  </svg>
);

const ArrowUpRightIcon = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <line x1="7" y1="17" x2="17" y2="7" />
    <polyline points="7 7 17 7 17 17" />
  </svg>
);

const ArrowRightIcon = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <line x1="5" y1="12" x2="19" y2="12" />
    <polyline points="12 5 19 12 12 19" />
  </svg>
);

const PlusToggleIcon = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <line x1="12" y1="5" x2="12" y2="19" />
    <line x1="5" y1="12" x2="19" y2="12" />
  </svg>
);

const GlobeIcon = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="12" cy="12" r="10" />
    <line x1="2" y1="12" x2="22" y2="12" />
    <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
  </svg>
);

const SendIcon = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z" />
  </svg>
);

const TgBackIcon = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <line x1="19" y1="12" x2="5" y2="12" />
    <polyline points="12 19 5 12 12 5" />
  </svg>
);

const TgMoreIcon = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <circle cx="12" cy="5" r="1.8" />
    <circle cx="12" cy="12" r="1.8" />
    <circle cx="12" cy="19" r="1.8" />
  </svg>
);

const TgClipIcon = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48" />
  </svg>
);

const TgSmileIcon = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="12" cy="12" r="10" />
    <path d="M8 14s1.5 2 4 2 4-2 4-2" />
    <line x1="9" y1="9" x2="9.01" y2="9" />
    <line x1="15" y1="9" x2="15.01" y2="9" />
  </svg>
);

const TgDoubleCheckIcon = ({ size = 15 }) => (
  <svg width={size} height={size} viewBox="0 0 18 14" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <polyline points="1 7.5 4.5 11 11 3" />
    <polyline points="6 7.5 9.5 11 16 3" />
  </svg>
);

// Core capabilities (PaperInk-inspired 1px hairline 3x2 grid)
const features = [
  {
    index: '01',
    icon: <TelegramIcon size={20} />,
    title: 'Pocky Telegram Bot',
    desc: 'Log expenses as easily as sending a chat message. Physical receipts are scanned by Gemini AI and categorized automatically.'
  },
  {
    index: '02',
    icon: <TargetIcon size={20} />,
    title: 'Smart Savings Goals',
    desc: 'Set clear savings targets from emergency funds to big purchases. Progress stays synced with your live net balance.'
  },
  {
    index: '03',
    icon: <WalletIcon size={20} />,
    title: 'Balance & Cashflow',
    desc: 'Monitor daily income and spending without spreadsheet formulas. Know your exact balance in real time across devices.'
  },
  {
    index: '04',
    icon: <FileTextIcon size={20} />,
    title: 'Reports & Analytics',
    desc: 'Inspect spending patterns through visual cashflow charts, category breakdowns, and clean printable PDF reports.'
  },
  {
    index: '05',
    icon: <AwardIcon size={20} />,
    title: 'Streaks & Milestones',
    desc: 'Build lasting financial discipline with consecutive logging streaks and collect milestone achievements along the way.'
  },
  {
    index: '06',
    icon: <LinkIcon size={20} />,
    title: 'Telegram ↔ Web Sync',
    desc: 'One account linked across platforms with one-time verification codes. Log in Telegram on the go, analyze on the web.'
  }
];

const steps = [
  {
    num: '01',
    title: 'Start on Telegram or Web',
    desc: `Open @${botUsername} on Telegram or launch the Pocketplan web app directly from your browser with no complex setup.`
  },
  {
    num: '02',
    title: 'Log Spending in Plain Text',
    desc: 'Send natural messages like "kopi 25k", upload a receipt photo for AI scanning, or enter transactions on the web dashboard.'
  },
  {
    num: '03',
    title: 'Track Habits & Export Reports',
    desc: 'Stay within category budgets, keep your daily logging streak alive, and export clean printable monthly reports anytime.'
  }
];

const companions = [
  {
    name: 'Pocky',
    role: 'Chat & Tips Assistant',
    desc: 'Logs expenses from Telegram and surfaces contextual budgeting tips.',
    render: () => <PockySvg width={56} height={60} />
  },
  {
    name: 'Koiny',
    role: 'Savings Companion',
    desc: 'Celebrates every milestone as you build consistent saving habits.',
    render: () => <KoinySvg size={58} />
  },
  {
    name: 'Pundi',
    role: 'Income Tracker',
    desc: 'Tracks inflows, bonuses, and steady cashflow growth on your dashboard.',
    render: () => <IncomeMascot size={56} />
  },
  {
    name: 'Hematy',
    role: 'Spending Guard',
    desc: 'Keeps daily expenses visible so your category budgets stay safe.',
    render: () => <ExpenseMascot size={56} />
  }
];

// Real Indonesian bot commands & responses preserved alongside English UI tagline
const botCommands = [
  {
    cmd: '/catat',
    hint: 'Log expense',
    example: 'nasi padang 32000',
    title: 'Pengeluaran Berhasil Dicatat',
    lines: [
      { k: 'Nominal', v: 'Rp 32.000' },
      { k: 'Kategori', v: 'Makanan' },
      { k: 'Status', v: 'Saldo diperbarui otomatis' }
    ]
  },
  {
    cmd: '/saldo',
    hint: 'Check balance',
    example: '',
    title: 'Ringkasan Saldo Saat Ini',
    lines: [
      { k: 'Saldo', v: 'Rp 3.250.000' },
      { k: 'Pemasukan', v: 'Rp 5.000.000' },
      { k: 'Pengeluaran', v: 'Rp 1.750.000' }
    ]
  },
  {
    cmd: '/budget',
    hint: 'Budget status',
    example: '',
    title: 'Anggaran Makanan',
    lines: [
      { k: 'Terpakai', v: 'Rp 850.000 / Rp 1.500.000' },
      { k: 'Rasio', v: '56% terpakai' },
      { k: 'Status', v: 'Aman' }
    ]
  },
  {
    cmd: '/streak',
    hint: 'Daily streak',
    example: '',
    title: 'Status Streak Aktif',
    lines: [
      { k: 'Aktif', v: '7 hari berturut-turut' },
      { k: 'Rekor', v: '14 hari terbaik' },
      { k: 'Catatan', v: 'Konsistensi berjalan lancar' }
    ]
  },
  {
    cmd: '/goal',
    hint: 'Savings goal',
    example: '',
    title: 'Target: Dana Darurat',
    lines: [
      { k: 'Terkumpul', v: 'Rp 5.000.000 / Rp 10.000.000' },
      { k: 'Progres', v: '50% tercapai' },
      { k: 'Aksi', v: 'Tersinkron dengan saldo web' }
    ]
  }
];

const faqs = [
  {
    q: 'Is Pocketplan completely free to use?',
    a: 'Yes, all tracking features across both the Pocky Telegram bot and the web dashboard are 100% free with no hidden charges.'
  },
  {
    q: 'Do I need to create a website account?',
    a: 'Not required. You can manage and log expenses entirely through the Telegram bot. A web account is optional when you want interactive analytics charts and printable reports.'
  },
  {
    q: 'How secure is my financial data?',
    a: 'Your financial data is private and accessible only by your account. Linking Telegram and web uses expiring one-time verification codes.'
  },
  {
    q: 'Can I use Pocketplan without Telegram?',
    a: 'Absolutely. You can register and use the web dashboard directly to record transactions, manage budgets, and track savings goals.'
  }
];

const LandingPage = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === 'dark';
  const [openFaq, setOpenFaq] = useState(0);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeCmd, setActiveCmd] = useState(0);
  const [scrolled, setScrolled] = useState(false);

  const toggleFaq = (i) => setOpenFaq((prev) => (prev === i ? null : i));

  useEffect(() => {
    document.documentElement.classList.add('lp-route');
    return () => {
      document.documentElement.classList.remove('lp-route');
    };
  }, []);

  useEffect(() => {
    document.title = 'Pocketplan – Smart Finance in Your Pocket';
    const metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc) {
      metaDesc.setAttribute(
        'content',
        'Pocketplan – Smart Finance in Your Pocket. Aplikasi keuangan pribadi gratis. Catat pengeluaran, atur tabungan, dan scan struk otomatis via AI di Web & Telegram Bot.'
      );
    }
  }, []);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const path = location.pathname.replace(/^\//, '');
    if (['features', 'how-it-works', 'commands', 'faq'].includes(path)) {
      const el = document.getElementById(path);
      if (el) setTimeout(() => el.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80);
    }
  }, [location.pathname]);

  const handleNavClick = (sectionId, e) => {
    e.preventDefault();
    setMobileMenuOpen(false);
    navigate(`/${sectionId}`);
    document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const activeBot = botCommands[activeCmd];

  return (
    <div className="landing-wrap">
      {/* Header */}
      <header className={`landing-nav ${scrolled ? 'is-scrolled' : ''}`}>
        <div className="landing-nav-inner">
          <Link to="/" className="brand landing-brand" aria-label="Pocketplan home">
            <img src={pocketLogo} alt="Pocketplan logo" className="brand-logo" width="34" height="34" />
            <span className="brand-title">Pocketplan</span>
          </Link>

          <nav className="landing-nav-links" aria-label="Public Navigation">
            <a href="/features" onClick={(e) => handleNavClick('features', e)} className="landing-nav-link">Features</a>
            <a href="/how-it-works" onClick={(e) => handleNavClick('how-it-works', e)} className="landing-nav-link">How It Works</a>
            <a href="/commands" onClick={(e) => handleNavClick('commands', e)} className="landing-nav-link">Commands</a>
            <a href="/faq" onClick={(e) => handleNavClick('faq', e)} className="landing-nav-link">FAQ</a>
          </nav>

          <div className="landing-nav-actions">
            <button
              type="button"
              className="lp-icon-btn"
              onClick={toggleTheme}
              aria-label={`Switch to ${isDark ? 'light' : 'dark'} mode`}
              title={`Switch to ${isDark ? 'light' : 'dark'} mode`}
            >
              {isDark ? <SunIcon size={17} /> : <MoonIcon size={17} />}
            </button>
            <Link to="/login" className="btn-landing-login">Login</Link>
            <Link to="/registration" className="btn-landing-register">Register</Link>

            <button
              type="button"
              className="landing-hamburger-btn"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                {mobileMenuOpen ? (
                  <>
                    <line x1="18" y1="6" x2="6" y2="18" />
                    <line x1="6" y1="6" x2="18" y2="18" />
                  </>
                ) : (
                  <>
                    <line x1="3" y1="7" x2="21" y2="7" />
                    <line x1="3" y1="12" x2="21" y2="12" />
                    <line x1="3" y1="17" x2="21" y2="17" />
                  </>
                )}
              </svg>
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="landing-mobile-drawer">
            <a href="/features" onClick={(e) => handleNavClick('features', e)} className="mobile-drawer-link">Features</a>
            <a href="/how-it-works" onClick={(e) => handleNavClick('how-it-works', e)} className="mobile-drawer-link">How It Works</a>
            <a href="/commands" onClick={(e) => handleNavClick('commands', e)} className="mobile-drawer-link">Commands</a>
            <a href="/faq" onClick={(e) => handleNavClick('faq', e)} className="mobile-drawer-link">FAQ</a>
            <div className="mobile-drawer-actions">
              <Link to="/login" className="btn-landing-login" onClick={() => setMobileMenuOpen(false)}>Login</Link>
              <Link to="/registration" className="btn-landing-register" onClick={() => setMobileMenuOpen(false)}>Register</Link>
            </div>
          </div>
        )}
      </header>

      <main id="main-content">
        {/* Hero — Asymmetric 2-column editorial layout */}
        <section className="landing-hero">
          <div className="landing-hero-inner">
            <div className="landing-hero-content">
              <div className="lp-eyebrow">
                <span className="lp-eyebrow-rule" aria-hidden="true" />
                <span>Personal Finance · Web &amp; Telegram</span>
              </div>
              <h1 className="landing-hero-title">
                Smart Expense Tracking Without the Hassle with <span className="lp-accent">Pocky</span>
              </h1>
              <p className="landing-hero-desc">
                Effortlessly manage daily cashflow, reach your savings goals, and stay on top of your financial health right from Telegram or a modern web dashboard.
              </p>
              <div className="landing-hero-cta">
                <a href={telegramUrl} target="_blank" rel="noopener noreferrer" className="cta-primary">
                  <TelegramIcon size={16} />
                  <span>Start via Telegram</span>
                </a>
                <Link to="/demo" className="cta-secondary">
                  <span>Try Interactive Demo</span>
                  <ArrowRightIcon size={15} />
                </Link>
              </div>
              <p className="lp-hero-meta">
                <span>Real-time sync</span>
                <span className="lp-dot" aria-hidden="true" />
                <span>One-time code link</span>
                <span className="lp-dot" aria-hidden="true" />
                <span>Free to use</span>
              </p>
            </div>

            {/* Authentic Telegram Chat Preview (Light & Dark Telegram Themes) */}
            <div className="landing-hero-preview tg-client" aria-label="Telegram bot conversation preview">
              <div className="tg-header">
                <span className="tg-header-icon" aria-hidden="true"><TgBackIcon size={18} /></span>
                <div className="tg-avatar">
                  <img src={pocketLogo} alt="Pocketplan Bot" width="40" height="40" fetchpriority="high" />
                </div>
                <div className="tg-header-meta">
                  <p className="tg-bot-name">Pocky — Pocketplan</p>
                  <p className="tg-bot-status">bot</p>
                </div>
                <span className="tg-header-icon" aria-hidden="true"><TgMoreIcon size={18} /></span>
              </div>

              <div className="tg-body">
                <div className="tg-date-pill">Today</div>

                <div className="tg-bubble tg-bubble-out">
                  <span className="tg-bubble-inline">
                    <span className="tg-bubble-text">nasi padang 32000</span>
                    <span className="tg-bubble-meta">
                      <span>12:30</span>
                      <TgDoubleCheckIcon size={13} />
                    </span>
                  </span>
                </div>

                <div className="tg-bubble-group">
                  <div className="tg-bubble tg-bubble-in">
                    <div className="tg-bubble-text">
                      <strong>Pengeluaran Berhasil Dicatat</strong><br />
                      Kategori: <strong>Makanan</strong><br />
                      Nominal: <strong className="tg-num">Rp 32.000</strong><br />
                      <span className="tg-bubble-last-row">
                        <span>Saldo diperbarui otomatis.</span>
                        <span className="tg-bubble-meta">12:30</span>
                      </span>
                    </div>
                  </div>
                  <div className="tg-inline-kb" aria-hidden="true">
                    <span className="tg-inline-btn">Cek Saldo</span>
                    <span className="tg-inline-btn">Riwayat</span>
                  </div>
                </div>

                <div className="tg-bubble tg-bubble-out">
                  <span className="tg-bubble-inline">
                    <span className="tg-bubble-text tg-cmd-link">/streak</span>
                    <span className="tg-bubble-meta">
                      <span>12:31</span>
                      <TgDoubleCheckIcon size={13} />
                    </span>
                  </span>
                </div>

                <div className="tg-bubble tg-bubble-in">
                  <div className="tg-bubble-text">
                    <strong>Status Streak: 7 Hari Aktif</strong><br />
                    <span className="tg-bubble-last-row">
                      <span>Konsistensi Anda berjalan lancar.</span>
                      <span className="tg-bubble-meta">12:31</span>
                    </span>
                  </div>
                </div>
              </div>

              <div className="tg-compose-bar" aria-hidden="true">
                <span className="tg-compose-icon"><TgSmileIcon size={18} /></span>
                <span className="tg-compose-input">Message</span>
                <span className="tg-compose-icon"><TgClipIcon size={17} /></span>
                <span className="tg-compose-send"><SendIcon size={14} /></span>
              </div>
            </div>
          </div>
        </section>

        {/* Features — 1px Hairline 3x2 Grid */}
        <section id="features" className="landing-section">
          <div className="lp-container">
            <div className="section-head">
              <div className="section-kicker">01 / Features</div>
              <h2 className="section-h2">Everything You Need for Effortless Finances</h2>
              <p className="section-sub">
                Focused tools to manage cashflow, build daily discipline, and reach your savings targets across web and chat.
              </p>
            </div>

            <div className="features-grid">
              {features.map((f) => (
                <article key={f.index} className="feature-card">
                  <div className="feature-card-top">
                    <div className="feature-icon-box">{f.icon}</div>
                    <span className="feature-index">{f.index}</span>
                  </div>
                  <h3>{f.title}</h3>
                  <p>{f.desc}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* How It Works — Editorial 3-Step Index */}
        <section id="how-it-works" className="landing-section lp-section-alt">
          <div className="lp-container">
            <div className="section-head">
              <div className="section-kicker">02 / How It Works</div>
              <h2 className="section-h2">Three Simple Steps to Get Started</h2>
              <p className="section-sub">
                No complicated setup or downloads required — start directly from your browser or Telegram.
              </p>
            </div>

            <div className="steps-grid">
              {steps.map((s) => (
                <div key={s.num} className="step-item">
                  <span className="step-bar" aria-hidden="true" />
                  <div className="step-num">{s.num}</div>
                  <h3>{s.title}</h3>
                  <p>{s.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Commands — Split Command Ledger */}
        <section id="commands" className="landing-section">
          <div className="lp-container">
            <div className="section-head">
              <div className="section-kicker">03 / Commands</div>
              <h2 className="section-h2">Quick Telegram Bot Commands</h2>
              <p className="section-sub">
                Select a command to preview how Pocky records and summarizes your finances in chat.
              </p>
            </div>

            <div className="cmd-ledger">
              <div className="cmd-list" role="tablist" aria-label="Telegram bot commands">
                {botCommands.map((b, i) => (
                  <button
                    key={b.cmd}
                    type="button"
                    role="tab"
                    aria-selected={activeCmd === i}
                    className={`cmd-item ${activeCmd === i ? 'is-active' : ''}`}
                    onClick={() => setActiveCmd(i)}
                  >
                    <span className="cmd-item-name">{b.cmd}</span>
                    <span className="cmd-item-hint">{b.hint}</span>
                  </button>
                ))}
              </div>

              <div className="cmd-panel" role="tabpanel">
                <div className="cmd-panel-head">
                  <code className="cmd-input">
                    {activeBot.cmd}
                    {activeBot.example ? ` ${activeBot.example}` : ''}
                  </code>
                  <span className="cmd-meta-label">Bot Response</span>
                </div>

                <div className="cmd-panel-body">
                  <div className="cmd-reply-title">{activeBot.title}</div>
                  <dl className="cmd-kv">
                    {activeBot.lines.map((row) => (
                      <div key={row.k}>
                        <dt>{row.k}</dt>
                        <dd>{row.v}</dd>
                      </div>
                    ))}
                  </dl>
                </div>

                <div className="cmd-panel-foot">
                  <a href={telegramUrl} target="_blank" rel="noopener noreferrer" className="cmd-try-link">
                    <span>Open @{botUsername}</span>
                    <ArrowUpRightIcon size={15} />
                  </a>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* FAQ — PaperInk-style 2-column hairline accordion */}
        <section id="faq" className="landing-section lp-section-alt">
          <div className="lp-container">
            <div className="faq-layout">
              <div className="faq-intro">
                <div className="section-kicker">04 / FAQ</div>
                <h2 className="section-h2">Frequently Asked Questions</h2>
                <p className="section-sub">
                  Clear answers on how Pocketplan and your Pocky assistant work together across web and Telegram.
                </p>
              </div>

              <div className="faq-list">
                {faqs.map((f, i) => {
                  const isOpen = openFaq === i;
                  return (
                    <div key={f.q} className={`faq-item ${isOpen ? 'is-open' : ''}`}>
                      <button
                        type="button"
                        className="faq-trigger"
                        onClick={() => toggleFaq(i)}
                        aria-expanded={isOpen}
                      >
                        <span>{f.q}</span>
                        <span className="faq-plus" aria-hidden="true">
                          <PlusToggleIcon size={15} />
                        </span>
                      </button>
                      <div className="faq-body">
                        <div className="faq-body-inner">
                          <p>{f.a}</p>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* Companions — Existing PocketPlan Mascots in clean hairline grid */}
        <section id="companions" className="landing-section lp-companions-section">
          <div className="lp-container">
            <div className="section-head">
              <div className="section-kicker">Meet the Companions</div>
              <h2 className="section-h2">Guided by the Pocketplan Crew</h2>
              <p className="section-sub">
                The same friendly mascots from your dashboard keep daily tracking clear, approachable, and consistent.
              </p>
            </div>
            <div className="companions-grid">
              {companions.map((c) => (
                <article key={c.name} className="companion-card">
                  <div className="companion-avatar">{c.render()}</div>
                  <div className="companion-meta">
                    <h3>{c.name}</h3>
                    <span className="companion-role">{c.role}</span>
                    <p>{c.desc}</p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* CTA Band — Flat tinted full-width section (no glow, no sparkle pill) */}
        <section className="landing-cta-band">
          <div className="lp-container">
            <div className="landing-cta-inner">
              <h2 className="landing-cta-title">
                Ready to Master Your Finances with <span className="lp-accent">Pocky</span>?
              </h2>
              <p className="landing-cta-desc">
                Start logging expenses from Telegram or explore full cashflow reports on the web dashboard.
              </p>
              <div className="landing-cta-actions">
                <a href={telegramUrl} target="_blank" rel="noopener noreferrer" className="cta-primary">
                  <TelegramIcon size={16} />
                  <span>Start via Telegram</span>
                </a>
                <Link to="/registration" className="cta-secondary">
                  <span>Create Web Account</span>
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Footer — Structured 4-column with PaperInk-style channel cards */}
      <footer className="landing-footer">
        <div className="lp-container">
          <div className="landing-footer-grid">
            <div className="landing-footer-col brand-col">
              <Link to="/" className="brand landing-footer-brand">
                <img src={pocketLogo} alt="Pocketplan logo" className="brand-logo" width="32" height="32" />
                <span className="brand-title">Pocketplan</span>
              </Link>
              <p className="landing-footer-tagline">
                Smart personal finance tracking integrated with a Telegram bot and clean web dashboard. Master your cashflow effortlessly.
              </p>
            </div>

            <div className="landing-footer-col">
              <div className="footer-col-title">Navigation</div>
              <ul className="footer-links-list">
                <li><a href="/features" onClick={(e) => handleNavClick('features', e)}>Features</a></li>
                <li><a href="/how-it-works" onClick={(e) => handleNavClick('how-it-works', e)}>How It Works</a></li>
                <li><a href="/commands" onClick={(e) => handleNavClick('commands', e)}>Commands</a></li>
                <li><a href="/faq" onClick={(e) => handleNavClick('faq', e)}>FAQ</a></li>
              </ul>
            </div>

            <div className="landing-footer-col">
              <div className="footer-col-title">Quick Access</div>
              <ul className="footer-links-list">
                <li><Link to="/login">Web App Sign In</Link></li>
                <li><Link to="/registration">Create Account</Link></li>
                <li><Link to="/demo">Interactive Demo</Link></li>
              </ul>
            </div>

            <div className="landing-footer-col">
              <div className="footer-col-title">Channels</div>
              <div className="footer-channels">
                <a href={telegramUrl} target="_blank" rel="noopener noreferrer" className="footer-channel-card">
                  <span className="footer-channel-icon"><TelegramIcon size={16} /></span>
                  <span className="footer-channel-meta">
                    <span className="footer-channel-name">Telegram Bot</span>
                    <span className="footer-channel-handle">@{botUsername}</span>
                  </span>
                  <span className="footer-channel-arrow"><ArrowUpRightIcon size={15} /></span>
                </a>
                <Link to="/demo" className="footer-channel-card">
                  <span className="footer-channel-icon"><GlobeIcon size={16} /></span>
                  <span className="footer-channel-meta">
                    <span className="footer-channel-name">Web App</span>
                    <span className="footer-channel-handle">pocketplan.ai.id</span>
                  </span>
                  <span className="footer-channel-arrow"><ArrowUpRightIcon size={15} /></span>
                </Link>
              </div>
            </div>
          </div>

          <div className="landing-footer-bottom">
            <p className="landing-footer-copy">
              &copy; {new Date().getFullYear()} Pocketplan. All rights reserved.
            </p>
            <span className="landing-footer-domain">pocketplan.ai.id</span>
          </div>
        </div>
      </footer>

      <FloatingMascot />
    </div>
  );
};

export default LandingPage;
