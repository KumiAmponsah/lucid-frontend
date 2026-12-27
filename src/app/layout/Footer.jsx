import React, { memo } from "react";
import { motion } from "framer-motion";
import { Link } from 'react-router-dom';
import { TERMS_APPROVED } from '../../data/terms.js';
import LogoMark from '../../assets/brand/Lucid-L.webp';
import LogoHorizontalBlack from '../../assets/brand/Lucid-horizontal black.webp';
import LogoHorizontalWhite from '../../assets/brand/Lucid-horizontal white.webp';

const fadeInUp = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0 }
};

const staggerContainer = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.08 }
  }
};

const NAVIGATION_LINKS = [
  { to: "/lucid/",         label: "Home" },
  { to: "/lucid/services", label: "Services" },
  { to: "/lucid/about",    label: "How it works" },
  { to: "/lucid/help",     label: "Help and support" },
  ...(TERMS_APPROVED ? [{ to: "/lucid/terms/client", label: "Terms" }] : []),
];

const ACCOUNT_LINKS = [
  { to: "/lucid/account",  label: "My account" },
  { to: "/lucid/cases",    label: "My requests" },
  { to: "/lucid/messages", label: "Messages" },
];

const JOIN_LINKS = [
  { to: "/lucid/signup?role=client",    label: "Request a service" },
  { to: "/lucid/signup?role=provider",  label: "Join as a Provider" },
  { to: "/lucid/signup?role=inspector", label: "Join as an Inspector" },
];

const FooterLink = memo(({ to, children }) => (
  <Link
    to={to}
    className="text-sm text-gray-600 dark:text-slate-400 hover:text-primary dark:hover:text-primary-light transition-colors"
  >
    {children}
  </Link>
));

const Footer = () => {
  return (
    <footer className="relative bg-primary dark:bg-[#0f1117] pt-10 sm:pt-24 pb-4 px-4 sm:px-6 lg:px-10 overflow-hidden">
      <motion.div
        className="relative mx-auto max-w-7xl bg-white dark:bg-[#1a1f2e] rounded-2xl sm:rounded-3xl shadow-2xl px-6 sm:px-10 lg:px-14 pt-6 sm:pt-8 pb-6"
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, margin: "-50px" }}
        variants={staggerContainer}
      >
        {/* Top: 4-column content grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10 lg:gap-8">
          {/* Brand Statement */}
          <motion.div variants={fadeInUp} className="flex flex-col gap-4">
            <h2 className="text-base font-bold text-gray-900 dark:text-slate-100">
              Lucidkonnect
            </h2>
            <p className="text-sm text-gray-600 dark:text-slate-400 leading-relaxed max-w-xs">
              Connecting Ghana with trusted local service providers.
            </p>
            <p className="text-sm text-gray-600 dark:text-slate-400 leading-relaxed max-w-xs">
              From home repairs and cleaning to auto services and construction, coordinated by Lucidkonnect.
            </p>
          </motion.div>

          {/* Navigation */}
          <motion.nav variants={fadeInUp} className="flex flex-col gap-4">
            <h2 className="text-base font-bold text-gray-900 dark:text-slate-100">
              Navigation
            </h2>
            <div className="flex flex-col gap-2.5">
              {NAVIGATION_LINKS.map((link, i) => (
                <FooterLink key={i} to={link.to}>{link.label}</FooterLink>
              ))}
            </div>
          </motion.nav>

          {/* Account */}
          <motion.nav variants={fadeInUp} className="flex flex-col gap-4">
            <h2 className="text-base font-bold text-gray-900 dark:text-slate-100">
              Account
            </h2>
            <div className="flex flex-col gap-2.5">
              {ACCOUNT_LINKS.map((link, i) => (
                <FooterLink key={i} to={link.to}>{link.label}</FooterLink>
              ))}
            </div>
          </motion.nav>

          {/* Join Lucidkonnect */}
          <motion.div variants={fadeInUp} className="flex flex-col gap-4">
            <h2 className="text-base font-bold text-gray-900 dark:text-slate-100">
              Join Lucidkonnect
            </h2>
            <div className="flex flex-col gap-2.5">
              {JOIN_LINKS.map(link => (
                <FooterLink key={link.to} to={link.to}>{link.label}</FooterLink>
              ))}
            </div>
            <p className="text-sm text-gray-600 dark:text-slate-400 leading-relaxed max-w-xs">
              Every request has a clear next step, with the people involved and service record in one place.
            </p>
          </motion.div>
        </div>

        {/* Bottom: Large logo — mobile shows the L mark only; desktop shows the horizontal wordmark */}
        <motion.div
          variants={fadeInUp}
          className="mt-6 sm:mt-8 flex items-center justify-center"
        >
          <img
            src={LogoMark}
            alt="Lucidkonnect"
            className="block md:hidden h-40 w-auto object-contain"
            width="160"
            height="160"
          />
          <div className="hidden md:block">
            <img
              src={LogoHorizontalBlack}
              alt="Lucidkonnect"
              className="block dark:hidden h-32 lg:h-40 w-auto object-contain"
            />
            <img
              src={LogoHorizontalWhite}
              alt="Lucidkonnect"
              className="hidden dark:block h-32 lg:h-40 w-auto object-contain"
            />
          </div>
        </motion.div>

        {/* Copyright + legal */}
        <motion.div
          variants={fadeInUp}
          className="mt-4 pt-4 border-t border-gray-100 dark:border-[#2d3748] flex flex-col sm:flex-row items-center justify-center gap-4 sm:gap-6"
        >
          <p className="text-xs text-gray-500 dark:text-slate-500 text-center">
            © {new Date().getFullYear()} Lucidkonnect. All rights reserved.
          </p>
        </motion.div>
      </motion.div>
    </footer>
  );
};

export default memo(Footer);
