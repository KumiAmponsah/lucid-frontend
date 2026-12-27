import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigateBack } from '../../hooks/useNavigateBack.js';
import { Link } from 'react-router-dom';
import { SUPPORT_EMAIL, SUPPORT_PHONE } from '../../config/support.js';
import { 
  ArrowLeft,
  MessageCircle,
  Mail,
  Phone,
  ChevronDown,
  ChevronUp,
  Search,
  FileText,
  BookOpen,
  Users,
  AlertCircle
} from 'lucide-react';
import { Card } from '../../components/ui';

const fadeIn = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0 }
};

const contactLinkClass = 'inline-flex min-h-11 w-full items-center justify-center rounded-lg border-2 border-primary px-4 py-2 text-sm font-semibold text-primary hover:bg-primary/10';

const FAQItem = ({ faq, expanded, onToggle }) => (
  <motion.div initial="hidden" animate="visible" variants={fadeIn} className="border-b border-gray-200 dark:border-[#1e293b] last:border-0">
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={expanded}
      className="w-full flex items-center justify-between py-4 text-left hover:bg-gray-50 dark:hover:bg-[#252b3b] transition-colors px-4 rounded-lg"
    >
      <span className="font-semibold text-gray-900 dark:text-slate-200 pr-4">{faq.question}</span>
      {expanded
        ? <ChevronUp className="w-5 h-5 text-gray-600 dark:text-slate-400 flex-shrink-0" aria-hidden="true" />
        : <ChevronDown className="w-5 h-5 text-gray-600 dark:text-slate-400 flex-shrink-0" aria-hidden="true" />}
    </button>
    <AnimatePresence>
      {expanded && (
        <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.3 }} className="overflow-hidden">
          <p className="text-gray-600 dark:text-slate-400 pb-4 px-4">{faq.answer}</p>
        </motion.div>
      )}
    </AnimatePresence>
  </motion.div>
);

const HelpSupport = () => {
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedFaq, setExpandedFaq] = useState(null);
  const [category, setCategory] = useState('');
  const handleBackClick = useNavigateBack('/lucid/', 600);

  const categories = [
    { id: 'getting-started', name: 'Getting Started', icon: BookOpen },
    { id: 'bookings', name: 'Bookings', icon: FileText },
    { id: 'payments', name: 'Payments', icon: AlertCircle },
    { id: 'account', name: 'Account', icon: Users }
  ];

  const faqs = [
    { category: 'getting-started', question: 'Which services can I request?', answer: 'Lucidkonnect currently covers plumbing, electrical work, auto mechanic services, cleaning, carpentry, construction work, and handyman services.' },
    { category: 'getting-started', question: 'Can I request a service as a Provider or Inspector?', answer: 'Provider and Inspector accounts can browse public services, but service requests require a Client account.' },
    { category: 'bookings', question: 'How does a service request work?', answer: 'Lucidkonnect reviews the request, clarifies details with you when needed, and coordinates an Inspector and Provider assignment. If no Inspector is available, you may agree once to proceed without one.' },
    { category: 'bookings', question: 'Can I choose or contact a Provider directly?', answer: 'No. Lucidkonnect coordinates the assignment. Provider profiles and direct contact details are not shown to Clients.' },
    { category: 'bookings', question: 'Do I have to agree to proceed without an Inspector?', answer: 'No. If Lucidkonnect cannot assign a suitable Inspector, you can choose whether to continue. If you agree, no additional Client setup form is required.' },
    { category: 'payments', question: 'Do I enter payment details when I submit a request?', answer: 'No. Lucidkonnect sends the bill after the work is complete. You check it first, then pay in the way your bill shows.' },
    { category: 'payments', question: 'Can I question a bill?', answer: 'Yes. Open the bill and choose "Something looks wrong with this bill". Lucidkonnect checks it and replies before you pay.' },
    { category: 'payments', question: 'Do I have to leave a review?', answer: 'No. A review after service completion is optional.' },
    { category: 'account', question: 'Are credentials required to create a Provider or Inspector account?', answer: 'No. Relevant credentials are optional. If evidence is submitted, it remains unverified until authorized Lucidkonnect staff review it.' },
    { category: 'account', question: 'Can Clients view Provider profile details?', answer: 'Clients cannot browse Provider profiles or see direct contact details. After assignment, the case may show a relevant credential title and Lucidkonnect verification badge if one has been verified.' },
  ];

  const filteredFaqs = faqs.filter(faq => 
    (!category || faq.category === category) &&
    [faq.question, faq.answer].some(text => text.toLowerCase().includes(searchQuery.trim().toLowerCase()))
  );

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-[#0f1117]">
      {/* Header */}
      <motion.header
        initial={{ y: -50, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        className="bg-white dark:bg-[#1a1f2e] shadow-sm dark:border-b dark:border-[#1e293b] sticky top-0 z-30"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="flex items-center gap-4">
            <button
              onClick={handleBackClick}
              aria-label="Go back"
              className="p-2 hover:bg-gray-100 dark:hover:bg-[#252b3b] rounded-lg transition-colors"
            >
              <ArrowLeft className="w-6 h-6 text-gray-700 dark:text-slate-300" />
            </button>
            <div>
              <h1 className="text-3xl font-bold text-gray-900 dark:text-slate-100">Help & Support</h1>
              <p className="text-gray-600 dark:text-slate-400 mt-1">Find answers and get assistance</p>
            </div>
          </div>
        </div>
      </motion.header>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Quick Contact Cards */}
        <motion.div
          initial="hidden"
          animate="visible"
          variants={fadeIn}
          className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6 mb-8"
        >
          <Card className="text-center">
            <div className="p-4 bg-primary/10 rounded-full w-16 h-16 flex items-center justify-center mx-auto mb-4">
              <MessageCircle className="w-8 h-8 text-primary" aria-hidden="true" />
            </div>
            <h2 className="text-lg font-bold text-gray-900 dark:text-slate-100 mb-2">Message us</h2>
            <p className="text-gray-600 dark:text-slate-400 text-sm mb-4">For an existing request or job, use its conversation with Lucidkonnect.</p>
            <Link to="/lucid/messages" className={contactLinkClass}>Open messages</Link>
          </Card>

          {SUPPORT_PHONE && <Card className="text-center">
            <div className="p-4 bg-green-50 dark:bg-green-900/20 rounded-full w-16 h-16 flex items-center justify-center mx-auto mb-4">
              <Phone className="w-8 h-8 text-green-600 dark:text-green-400" aria-hidden="true" />
            </div>
            <h2 className="text-lg font-bold text-gray-900 dark:text-slate-100 mb-2">Call us</h2>
            <p className="text-gray-600 dark:text-slate-400 text-sm mb-4">Speak to the Lucidkonnect team.</p>
            <a href={`tel:${SUPPORT_PHONE.replace(/\s/g, '')}`} className={contactLinkClass}>{SUPPORT_PHONE}</a>
          </Card>}

          {SUPPORT_EMAIL && <Card className="text-center">
            <div className="p-4 bg-orange-50 dark:bg-orange-900/20 rounded-full w-16 h-16 flex items-center justify-center mx-auto mb-4">
              <Mail className="w-8 h-8 text-orange-600 dark:text-orange-400" aria-hidden="true" />
            </div>
            <h2 className="text-lg font-bold text-gray-900 dark:text-slate-100 mb-2">Email us</h2>
            <p className="text-gray-600 dark:text-slate-400 text-sm mb-4">Include your request reference if you have one.</p>
            <a href={`mailto:${SUPPORT_EMAIL}`} className={contactLinkClass}>{SUPPORT_EMAIL}</a>
          </Card>}
        </motion.div>

        <div>
          {/* FAQs Section */}
          <motion.div
            initial="hidden"
            animate="visible"
            variants={fadeIn}
            className="space-y-6"
          >
            <Card>
              <h2 className="text-2xl font-bold text-gray-900 dark:text-slate-100 mb-6">Frequently Asked Questions</h2>

              {/* Search */}
              <div className="relative mb-6">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400 dark:text-slate-500" />
                <input
                  type="search"
                  aria-label="Search frequently asked questions"
                  placeholder="Search FAQs..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full bg-white dark:bg-[#252b3b] dark:text-slate-200 dark:placeholder-slate-500 pl-12 pr-4 py-3 border-2 border-gray-200 dark:border-[#2d3748] rounded-lg focus:border-blue-600 focus:outline-none"
                />
              </div>

              {/* Category Filters */}
              <div className="flex flex-wrap gap-2 mb-6">
                {categories.map((cat) => {
                  const Icon = cat.icon;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      aria-pressed={category === cat.id}
                      onClick={() => { setCategory(current => current === cat.id ? '' : cat.id); setExpandedFaq(null); }}
                      className={`px-4 py-2 rounded-lg transition-colors text-sm font-medium flex items-center gap-2 ${category === cat.id ? 'bg-primary text-white' : 'bg-gray-100 dark:bg-[#252b3b] text-gray-700 dark:text-slate-300 hover:bg-primary/10 dark:hover:bg-primary/20 hover:text-primary'}`}
                    >
                      <Icon className="w-4 h-4" />
                      {cat.name}
                    </button>
                  );
                })}
              </div>

              {/* FAQ List */}
              <div>
                {filteredFaqs.length > 0 ? (
                  filteredFaqs.map(faq => (
                    <FAQItem key={faq.question} faq={faq} expanded={expandedFaq === faq.question} onToggle={() => setExpandedFaq(current => current === faq.question ? null : faq.question)} />
                  ))
                ) : (
                  <div className="text-center py-12">
                    <AlertCircle className="w-16 h-16 text-gray-400 dark:text-slate-500 mx-auto mb-4" />
                    <p className="text-gray-600 dark:text-slate-400">No questions match. Try another word or topic.</p>
                  </div>
                )}
              </div>
            </Card>

          </motion.div>
        </div>
      </div>
    </div>
  );
};

export default HelpSupport;
