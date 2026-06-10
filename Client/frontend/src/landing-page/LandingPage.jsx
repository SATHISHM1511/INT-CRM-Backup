import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

const Navbar = ({ onGetStarted, onLogin, onContact, onDownload, onAbout }) => {
  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const closeMenu = () => setMobileMenuOpen(false);

  return (
    <header className={`fixed top-0 left-0 w-full transition-all duration-300 ${scrolled ? 'bg-white/80 backdrop-blur-md border-b border-black/5 shadow-sm py-4' : 'bg-transparent py-6'} ${mobileMenuOpen ? 'z-[1001]' : 'z-50'}`}>
      <div className="container mx-auto px-6 flex justify-between items-center relative gap-4">
        <div className="flex items-center gap-3 relative z-[1002]">
          <img src="/logo/icon.png" alt="Skandax INT Logo" className="w-8 h-8 rounded-lg object-contain" />
          <span className="text-2xl font-extrabold text-landing-dark tracking-tighter">Skandax<span className="text-landing-primary font-black uppercase text-xl ml-0.5">INT</span></span>
        </div>

        {/* Desktop Navigation */}
        <nav className="hidden md:flex gap-10">
          {['Features', 'Solutions', 'Pricing', 'About'].map((item) => (
            <a key={item} href={item === 'Pricing' || item === 'About' ? '#' : `#${item.toLowerCase()}`} onClick={(e) => {
              if (item === 'Pricing') { e.preventDefault(); onGetStarted(); }
              if (item === 'About') { e.preventDefault(); onAbout(); }
            }} className="font-medium text-slate-500 hover:text-landing-primary transition-colors">{item}</a>
          ))}
        </nav>

        {/* Desktop Buttons */}
        <div className="hidden md:flex items-center gap-6">
          <button onClick={onDownload} className="flex items-center gap-2 font-bold text-slate-500 hover:text-landing-dark transition-colors">
            <svg className="w-5 h-5 text-landing-primary" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a2 2 0 002 2h12a2 2 0 002-2v-1m-4-4l-4 4m0 0l-4-4m4 4V4" /></svg>
            Download
          </button>
          <button onClick={() => navigate('/login')} className="font-semibold text-landing-dark hover:text-landing-primary transition-colors">Login</button>
          <button onClick={onGetStarted} className="btn-landing-primary">Get Started</button>
        </div>

        {/* Mobile Actions: Login + Hamburger toggle */}
        <div className="md:hidden flex items-center gap-5 relative z-[1002]">
          <button onClick={() => navigate('/login')} className="font-semibold text-landing-dark hover:text-landing-primary transition-colors">Login</button>
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="text-landing-dark focus:outline-none"
          >
            {mobileMenuOpen ? (
              <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
              </svg>
            ) : (
              <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            )}
          </button>
        </div>

        {/* Mobile Menu Overlay */}
        <div
          style={{
            position: 'fixed',
            top: 0,
            right: 0,
            height: '100vh',
            width: '100%',
            background: 'white',
            zIndex: 1000,
            flexDirection: 'column',
            gap: '20px',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px'
          }}
          className={`md:hidden flex transition-transform duration-300 ease-in-out ${mobileMenuOpen ? 'translate-x-0' : 'translate-x-full'}`}
        >
          {['Features', 'Solutions', 'Pricing', 'About'].map((item) => (
            <a
              key={item}
              href={item === 'Pricing' || item === 'About' ? '#' : `#${item.toLowerCase()}`}
              onClick={(e) => {
                closeMenu();
                if (item === 'Pricing') { e.preventDefault(); onGetStarted(); }
                if (item === 'About') { e.preventDefault(); onAbout(); }
              }}
              className="text-2xl font-medium text-slate-700 hover:text-landing-primary transition-colors py-2 w-full text-center"
            >
              {item}
            </a>
          ))}

          <button
            onClick={() => { closeMenu(); onDownload(); }}
            className="text-2xl font-bold text-slate-700 hover:text-landing-primary transition-colors py-2 w-full text-center"
          >
            Download
          </button>

          <button
            onClick={() => { closeMenu(); onGetStarted(); }}
            className="btn-landing-primary text-xl px-10 py-4 mt-6 w-full max-w-sm"
          >
            Get Started
          </button>
        </div>
      </div>
    </header>
  );
};

const Hero = ({ onStart, onWatchDemo }) => (
  <section className="relative pt-32 pb-20 lg:pt-48 lg:pb-32 overflow-hidden bg-white bg-[radial-gradient(circle_at_top_right,_var(--tw-gradient-stops))] from-blue-50 via-white to-white">
    <div className="container mx-auto px-6 grid lg:grid-cols-2 gap-12 items-center">
      <div className="animate-fade-in-up">
        <span className="inline-block px-4 py-1 rounded-full landing-bg-blue-100 text-landing-primary text-sm font-bold mb-6">Platform for Scale</span>
        <h1 className="text-5xl lg:text-7xl font-extrabold leading-[1.1] text-landing-dark mb-6">
          Transform Customer Relations Into <span className="text-landing-primary">Growth</span>
        </h1>
        <p className="text-xl text-slate-500 mb-10 max-w-lg">
          Experience the next generation of CRM. Manage leads, automate workflows, and close deals faster with our AI-driven platform.
        </p>
        <div className="flex flex-wrap gap-4 mb-12">
          <button onClick={onStart} className="btn-landing-primary py-4 px-10 text-lg">Start Free Trial</button>
          <button onClick={onWatchDemo} className="btn-outline py-4 px-10 text-lg flex items-center gap-3 group">
            <span className="w-8 h-8 rounded-full bg-landing-primary/10 flex items-center justify-center group-hover:bg-landing-primary/20 transition-colors">
              <span className="text-landing-primary ml-0.5">▶</span>
            </span>
            Watch Demo
          </button>
        </div>
        <div className="flex gap-10 items-center">
          <div>
            <div className="text-2xl font-bold text-landing-dark">10k+</div>
            <div className="text-sm text-slate-500">Active Users</div>
          </div>
          <div className="w-px h-10 bg-slate-200"></div>
          <div>
            <div className="text-2xl font-bold text-landing-dark">4.9/5</div>
            <div className="text-sm text-slate-500">User Rating</div>
          </div>
        </div>
      </div>
      <div className="relative animate-fade-in-up delay-300">
        <div className="glass-card aspect-[4/3] rotate-y-[-10deg] hover:rotate-0 transition-transform duration-700 overflow-hidden flex flex-col group border border-white/40">
          <div className="h-10 bg-slate-50 flex items-center px-4 gap-2 border-b border-slate-100">
            <div className="flex gap-1.5">
              <span className="w-3 h-3 rounded-full bg-red-400/80"></span>
              <span className="w-3 h-3 rounded-full bg-amber-400/80"></span>
              <span className="w-3 h-3 rounded-full bg-emerald-400/80"></span>
            </div>
            <div className="mx-auto bg-white/80 border border-slate-100 px-3 py-1 rounded text-[10px] font-bold text-slate-400">crm.skandax.int/dashboard</div>
          </div>
          <div className="flex-1 flex bg-white/50">
            <div className="w-16 border-r border-slate-100 bg-slate-50/30 p-4 space-y-4">
              {[1, 2, 3, 4, 5].map(i => (
                <div key={i} className={`h-2 rounded-full ${i === 1 ? 'bg-landing-primary/20 w-8' : 'bg-slate-200 w-6'}`}></div>
              ))}
            </div>
            <div className="flex-1 p-6 space-y-6">
              <div className="flex justify-between items-end">
                <div>
                  <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Total Revenue</h4>
                  <p className="text-xl font-black text-landing-dark">$142,420.00</p>
                </div>
                <div className="flex gap-1">
                  {[40, 70, 45, 90, 65, 80].map((h, i) => (
                    <div key={i} style={{ height: `${h / 3}px` }} className={`w-1.5 rounded-full ${i === 3 ? 'bg-landing-primary' : 'bg-landing-primary/20'}`}></div>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                {[
                  { label: 'Deals', value: '24', color: 'bg-blue-500' },
                  { label: 'Leads', value: '142', color: 'bg-emerald-500' },
                  { label: 'Tasks', value: '12', color: 'bg-amber-500' }
                ].map((stat, i) => (
                  <div key={i} className="bg-white p-3 rounded-2xl border border-slate-100 shadow-sm">
                    <div className="text-[8px] font-black text-slate-400 uppercase mb-1">{stat.label}</div>
                    <div className="flex items-center gap-2">
                      <div className={`w-1.5 h-1.5 rounded-full ${stat.color}`}></div>
                      <span className="text-sm font-black text-landing-dark">{stat.value}</span>
                    </div>
                  </div>
                ))}
              </div>

              <div className="space-y-3">
                <h5 className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Recent Activity</h5>
                {[1, 2].map(i => (
                  <div key={i} className="flex gap-3 items-center bg-white/80 p-3 rounded-2xl border border-dashed border-slate-200">
                    <div className="w-8 h-8 rounded-full bg-slate-100 flex-shrink-0"></div>
                    <div className="space-y-1.5 flex-1">
                      <div className="h-2 bg-slate-200 rounded-full w-24"></div>
                      <div className="h-1.5 bg-slate-100 rounded-full w-full"></div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </section>
);

const Features = () => {
  const coreFeatures = [
    { icon: '💬', title: 'Unified Messaging', desc: 'Centralize all client communication from WhatsApp, Email, and SMS in one thread.' },
    { icon: '📦', title: 'Central Knowledge Base', desc: 'Securely store and organize all company assets and project files in a single vault.' },
    { icon: '📝', title: 'Doc Approval Workflow', desc: 'Streamline paperwork with automated multi-level approval for contracts and invoices.' },
    { icon: '📧', title: 'Smart Email Suite', desc: 'Deep email integration with tracking, templates, and automated follow-up sequences.' },
    { icon: '🗓️', title: 'Intelligent Calendar', desc: 'Auto-sync with Outlook/Google and schedule meetings based on team availability.' },
    { icon: '📁', title: 'Unlimited Doc Store', desc: 'Secure cloud storage for all your client contracts, proposals, and project assets.' },
  ];

  const aiFeatures = [
    { icon: '🤖', title: 'AI Meeting MOM', desc: 'Auto-record meetings with AI transcription that generates Minutes of Meetings (MOM) instantly.' },
    { icon: '📸', title: 'Visual Screenshot Agent', desc: 'Maintain transparency with a background agent that monitors active project workflows.' },
    { icon: '🖱️', title: 'Productivity Tracking', desc: 'Advanced keyboard and mouse activity tracking to analyze team efficiency and patterns.' },
  ];

  return (
    <section id="features" className="py-32 bg-slate-50">
      <div className="container mx-auto px-6">
        <div className="text-center max-w-3xl mx-auto mb-20 animate-fade-in-up">
          <span className="text-landing-primary font-bold tracking-widest uppercase text-sm mb-4 block">Capabilities</span>
          <h2 className="text-4xl lg:text-6xl font-extrabold text-landing-dark mb-6 leading-tight">Everything You Need To <span className="text-landing-primary">Conquer</span></h2>
          <p className="text-xl text-slate-500 font-medium">From basic communication to advanced AI-driven monitoring, we have it all.</p>
        </div>

        {/* Core Features Grid */}
        <div className="grid md:grid-cols-3 gap-8 mb-12">
          {coreFeatures.map((f, i) => (
            <div key={i} className="bg-white p-10 rounded-[2.5rem] border border-black/5 hover:-translate-y-2 transition-all duration-300 hover:shadow-2xl hover:shadow-blue-500/5 group">
              <div className="text-5xl mb-8 group-hover:scale-110 transition-transform duration-300">{f.icon}</div>
              <h3 className="text-2xl font-bold mb-4 text-landing-dark">{f.title}</h3>
              <p className="text-slate-500 leading-relaxed font-medium">{f.desc}</p>
            </div>
          ))}
        </div>

        {/* AI & Monitoring Section */}
        <div className="bg-[#172554] rounded-[3rem] p-12 lg:p-16 relative overflow-hidden">
          <div className="relative z-10">
            <h3 className="text-white text-3xl font-black mb-10 flex items-center gap-4">
              <span className="w-12 h-1 bg-landing-primary rounded-full"></span>
              Advanced Monitoring & AI
            </h3>
            <div className="grid md:grid-cols-3 gap-8">
              {aiFeatures.map((f, i) => (
                <div key={i} className="bg-white/5 backdrop-blur-md p-8 rounded-3xl border border-white/10 hover:bg-white/10 transition-all duration-300">
                  <div className="text-4xl mb-6">{f.icon}</div>
                  <h4 className="text-xl font-bold text-white mb-3">{f.title}</h4>
                  <p className="text-blue-100/60 leading-relaxed text-sm font-medium">{f.desc}</p>
                </div>
              ))}
            </div>
          </div>
          <div className="absolute top-0 right-0 w-96 h-96 bg-landing-primary/20 rounded-full blur-[120px]"></div>
        </div>
      </div>
    </section>
  );
};

const Solutions = () => {
  const solutions = [
    {
      tag: 'Sales Teams',
      title: 'Close Deals 40% Faster',
      desc: 'Automate your lead follow-ups and use AI MOM to never miss a detail from a discovery call. Perfect for high-growth sales departments.',
      img: '📈'
    },
    {
      tag: 'Digital Agencies',
      title: 'Complete Project Transparency',
      desc: 'Use the Screenshot Agent and Productivity Tracking to provide clients with verifiable proof of work and streamline billable hours.',
      img: '🎨'
    },
    {
      tag: 'Enterprise Growth',
      title: 'Unified Global Operations',
      desc: 'Centralize communication across regions with Unified Messaging and secure Document Workflows for multi-national compliance.',
      img: '🏢'
    }
  ];

  return (
    <section id="solutions" className="py-32 bg-white">
      <div className="container mx-auto px-6">
        <div className="flex flex-col lg:flex-row gap-20 items-center">
          <div className="lg:w-1/3">
            <span className="text-landing-primary font-bold tracking-widest uppercase text-sm mb-4 block">Use Cases</span>
            <h2 className="text-4xl lg:text-5xl font-black text-landing-dark mb-8 leading-tight">Tailored Solutions for <span className="text-landing-primary">Every Goal</span></h2>
            <p className="text-lg text-slate-500 font-medium mb-10 leading-relaxed">Whether you are a scaling startup or a global enterprise, Skandax INT adapts to your unique business logic.</p>
            <button className="px-8 py-4 bg-slate-900 text-white font-bold rounded-2xl hover:bg-landing-primary transition-all">Explore All Industries</button>
          </div>

          <div className="lg:w-2/3 grid md:grid-cols-2 gap-8">
            {solutions.map((s, i) => (
              <div key={i} className={`p-10 rounded-[3rem] border border-slate-100 transition-all duration-500 group hover:shadow-2xl hover:shadow-blue-500/10 ${i === 2 ? 'md:col-span-2 bg-landing-bg-blue/30' : 'bg-white'}`}>
                <div className="w-14 h-14 bg-white shadow-xl rounded-2xl flex items-center justify-center text-3xl mb-8 group-hover:scale-110 transition-transform">{s.img}</div>
                <span className="text-landing-primary font-black uppercase text-[10px] tracking-[0.2em] mb-3 block">{s.tag}</span>
                <h3 className="text-2xl font-extrabold text-landing-dark mb-4">{s.title}</h3>
                <p className="text-slate-500 font-medium leading-relaxed">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};

const DarkSection = ({ onJoin }) => (
  <section className="py-24">
    <div className="container mx-auto px-6">
      <div className="bg-[#172554] rounded-[3rem] p-12 lg:p-24 relative overflow-hidden group">
        <div className="relative z-10 lg:w-1/2">
          <h2 className="text-4xl lg:text-5xl font-extrabold text-white mb-8 leading-tight">Ready to scale your business?</h2>
          <p className="text-xl text-blue-100/70 mb-12">Join over 10,000 businesses already using Skandax INT to drive revenue and customer satisfaction.</p>
          <button onClick={onJoin} className="px-10 py-4 bg-white text-landing-dark font-bold rounded-full hover:scale-105 transition-transform">Join Now</button>
        </div>
        <div className="absolute top-0 right-0 w-full lg:w-1/2 h-full bg-gradient-to-l from-landing-primary/20 to-transparent group-hover:scale-110 transition-transform duration-1000"></div>
        <div className="absolute -bottom-24 -right-24 w-96 h-96 bg-landing-primary/30 rounded-full blur-[100px] pointer-events-none"></div>
      </div>
    </div>
  </section>
);

const Footer = ({ onContact, onAbout }) => (
  <footer className="pt-24 pb-12 border-t border-slate-100">
    <div className="container mx-auto px-6">
      <div className="grid lg:grid-cols-4 gap-12 mb-16">
        <div className="lg:col-span-2">
          <div className="flex items-center gap-3 mb-6">
            <img src="/logo/icon.png" alt="Skandax INT Logo" className="w-8 h-8 rounded-lg object-contain" />
            <span className="text-2xl font-extrabold text-landing-dark tracking-tighter">Skandax<span className="text-landing-primary font-black uppercase text-xl ml-0.5">INT</span></span>
          </div>
          <p className="text-slate-500 max-w-sm">The premium choice for modern businesses looking to scale their operations with Skandax INT.</p>
        </div>
        {['Product', 'Company'].map(title => (
          <div key={title}>
            <h4 className="font-bold text-landing-dark mb-6">{title}</h4>
            <ul className="space-y-4">
              {['Features', 'Security', 'About', 'Contact'].map(link => (
                <li key={link}>
                  {link === 'Contact' ? (
                    <button onClick={onContact} className="text-slate-500 hover:text-landing-primary transition-colors">Contact</button>
                  ) : link === 'About' ? (
                    <button onClick={onAbout} className="text-slate-500 hover:text-landing-primary transition-colors">About</button>
                  ) : (
                    <a href="#" className="text-slate-500 hover:text-landing-primary transition-colors">{link}</a>
                  )}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="pt-8 border-t border-slate-100 text-center text-slate-400 text-sm">
        &copy; 2026 Skandax INT. All rights reserved. Built with React & Tailwind.
      </div>
    </div>
  </footer>
);

import PricingPage from './Pricing';
import AuthPage from './Auth';
import ContactPage from './Contact';
import AboutPage from './About';
import DownloadPage from './DownloadPage';
import Chatbot from './Chatbot';
import Dashboard from './Dashboard';
import Tasks from './Tasks';
import Projects from './Projects';
import Meetings from './Meetings';

const VideoModal = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 backdrop-blur-2xl bg-black/60 animate-fade-in">
      <div className="relative w-full max-w-6xl aspect-video bg-black rounded-[2rem] overflow-hidden shadow-3xl border border-white/10 animate-scale-in">
        <button
          onClick={onClose}
          className="absolute top-6 right-6 z-20 w-12 h-12 bg-white/10 hover:bg-white/20 backdrop-blur-md rounded-full flex items-center justify-center text-white transition-all border border-white/10 group shadow-lg"
        >
          <span className="text-2xl group-hover:rotate-90 transition-transform">✕</span>
        </button>
        <video
          autoPlay
          controls
          className="w-full h-full object-contain"
          src="/video/CRM Demo Video.mp4"
        >
          Your browser does not support the video tag.
        </video>
        <div className="absolute top-6 left-6 z-20 flex items-center gap-3 bg-black/40 backdrop-blur-md px-6 py-2.5 rounded-full border border-white/10">
          <div className="w-2 h-2 bg-red-600 rounded-full animate-pulse shadow-[0_0_10px_rgba(220,38,38,0.5)]"></div>
          <span className="text-white font-black text-xs tracking-widest uppercase">Playing Demo</span>
        </div>
      </div>
    </div>
  );
};

const Slideshow = () => {
  const images = [
    "/photo/login.jpeg",
    "/photo/dashboard.jpeg",
    "/photo/task.png",
    "/photo/project.png",
    "/photo/project2.jpeg",
    "/photo/meeting.png",
    "/photo/meeting2.jpeg",
    "/photo/chat.png",
    "/photo/messages.jpeg",
    "/photo/leave.jpeg",
    "/photo/annousments.jpeg",
    "/photo/employee.jpeg",
    "/photo/eod.jpeg",
    "/photo/documents.jpeg",
    "/photo/devices.jpeg",
    "/photo/attendance.jpeg",
    "/photo/settings.png",
    "/photo/settings2.png"
  ];

  const [currentIndex, setCurrentIndex] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % images.length);
    }, 5000);
    return () => clearInterval(timer);
  }, [images.length]);

  const nextSlide = () => setCurrentIndex((prev) => (prev + 1) % images.length);
  const prevSlide = () => setCurrentIndex((prev) => (prev - 1 + images.length) % images.length);

  return (
    <section id="showcase" className="py-32 bg-[#0F172A] border-y border-white/5 overflow-hidden">
      <div className="container mx-auto px-6 text-center mb-16">
        <span className="text-landing-primary font-bold tracking-widest uppercase text-xs mb-4 block">Platform Gallery</span>
        <h2 className="text-5xl lg:text-7xl font-black text-white mb-6 tracking-tight">
          Visual <span className="text-landing-primary italic">Command Center</span>
        </h2>
        <p className="text-xl text-slate-400 font-medium italic max-w-2xl mx-auto">
          Explore every corner of the Skandax INT ecosystem through our live interface gallery.
        </p>
      </div>

      <div className="container mx-auto px-6 max-w-6xl relative group">
        <div className="relative h-[650px] w-full rounded-[3rem] overflow-hidden border border-white/10 shadow-3xl bg-slate-900 group">
          <div className="absolute inset-0 bg-gradient-to-t from-slate-900 via-transparent to-transparent opacity-60 z-10 pointer-events-none"></div>

          {images.map((img, index) => (
            <div
              key={index}
              className={`absolute inset-0 transition-opacity duration-1000 ease-in-out ${index === currentIndex ? 'opacity-100' : 'opacity-0'}`}
            >
              <img src={img} alt={`Slide ${index}`} className="w-full h-full object-cover" />
            </div>
          ))}

          {/* Controls */}
          <div className="absolute inset-x-0 bottom-10 flex items-center justify-between px-10 z-20">
            <button
              onClick={prevSlide}
              className="w-14 h-14 bg-white/10 backdrop-blur-xl border border-white/10 rounded-2xl flex items-center justify-center text-white hover:bg-landing-primary transition-all shadow-xl group/btn"
            >
              <span className="text-2xl group-hover/btn:-translate-x-1 transition-transform">←</span>
            </button>
            <div className="flex gap-3">
              {images.slice(0, 10).map((_, i) => (
                <button
                  key={i}
                  onClick={() => setCurrentIndex(i)}
                  className={`h-2 rounded-full transition-all duration-500 ${i === currentIndex ? 'w-12 bg-landing-primary' : 'w-2 bg-white/20'}`}
                />
              ))}
              {images.length > 10 && <span className="text-white/20 text-xs font-bold leading-none">...</span>}
            </div>
            <button
              onClick={nextSlide}
              className="w-14 h-14 bg-white/10 backdrop-blur-xl border border-white/10 rounded-2xl flex items-center justify-center text-white hover:bg-landing-primary transition-all shadow-xl group/btn"
            >
              <span className="text-2xl group-hover/btn:translate-x-1 transition-transform">→</span>
            </button>
          </div>

          {/* Index Counter */}
          <div className="absolute top-8 right-8 z-20 bg-black/40 backdrop-blur-md px-4 py-2 rounded-full border border-white/10">
            <span className="text-white font-black text-sm tracking-widest">{currentIndex + 1} / {images.length}</span>
          </div>
        </div>

        {/* Dynamic Thumbnails */}
        <div className="mt-10 flex gap-4 overflow-x-auto pb-4 custom-scrollbar no-scrollbar scroll-smooth">
          {images.map((img, i) => (
            <button
              key={i}
              onClick={() => setCurrentIndex(i)}
              className={`flex-shrink-0 w-32 h-20 rounded-2xl overflow-hidden border-2 transition-all ${i === currentIndex ? 'border-landing-primary scale-105 shadow-lg shadow-landing-primary/20' : 'border-white/5 opacity-40 hover:opacity-100'}`}
            >
              <img src={img} className="w-full h-full object-cover" alt={`Thumb ${i}`} />
            </button>
          ))}
        </div>
      </div>
      <style dangerouslySetInnerHTML={{
        __html: `
        .no-scrollbar::-webkit-scrollbar { display: none; }
        .no-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
      `}} />
    </section>
  );
};


function LandingPage() {
  const [view, setView] = useState('landing');
  const [showVideo, setShowVideo] = useState(false);
  const navigate = useNavigate();

  if (view === 'dashboard') {
    return <Dashboard setView={setView} />;
  }
  if (view === 'tasks') {
    return <Tasks setView={setView} />;
  }
  if (view === 'projects') {
    return <Projects setView={setView} />;
  }
  if (view === 'meetings') {
    return <Meetings setView={setView} />;
  }

  if (view === 'pricing') {
    return <PricingPage
      onBack={() => setView('landing')}
      onUpgrade={() => setView('auth_signup')}
    />;
  }

  if (view === 'contact') {
    return <ContactPage onBack={() => setView('landing')} />;
  }

  if (view === 'about') {
    return <AboutPage onBack={() => setView('landing')} />;
  }

  if (view === 'download') {
    return <DownloadPage onBack={() => setView('landing')} />;
  }

  if (view === 'auth_signup') {
    return <AuthPage
      type="signup"
      onBack={() => setView('landing')}
      onSuccess={() => setView('dashboard')}
    />;
  }

  if (view === 'auth_login') {
    // Redirect to main login page instead of internal AuthPage
    navigate('/login');
    return null;
  }

  return (
    <div className="min-h-screen font-outfit bg-white">
      <Navbar
        onGetStarted={() => setView('pricing')}
        onLogin={() => navigate('/login')}
        onContact={() => setView('contact')}
        onAbout={() => setView('about')}
        onDownload={() => setView('download')}
      />
      <main>
        <Hero
          onStart={() => setView('pricing')}
          onWatchDemo={() => setShowVideo(true)}
        />
        <Features />
        <Slideshow />
        <Solutions />
        <DarkSection onJoin={() => setView('pricing')} />
      </main>
      <Footer onContact={() => setView('contact')} onAbout={() => setView('about')} />
      <Chatbot />
      <VideoModal isOpen={showVideo} onClose={() => setShowVideo(false)} />
    </div>
  );
}

export default LandingPage;
