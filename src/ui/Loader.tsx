import { motion } from 'framer-motion';

export function Loader() {
  return (
    <motion.div exit={{ opacity: 0 }} transition={{ duration: 0.7 }} className="fixed inset-0 z-20 grid place-items-center bg-void" role="status">
      <div className="flex flex-col items-center gap-5">
        <svg className="loader" width="96" height="96" viewBox="0 0 96 96" aria-hidden="true">
          <g fill="none" stroke="#6f9fe8" strokeWidth="2" strokeLinecap="round">
            <path d="M48 48C36 40 30 30 20 26" /><path d="M48 48C60 42 64 28 76 22" /><path d="M48 48C40 58 36 68 26 76" /><path d="M48 48C60 54 68 60 78 70" />
          </g>
          <circle cx="48" cy="48" r="9" fill="#f472b6" /><circle cx="20" cy="26" r="5" fill="#22d3ee" /><circle cx="76" cy="22" r="5" fill="#a78bfa" />
          <circle cx="26" cy="76" r="5" fill="#34d399" /><circle cx="78" cy="70" r="5" fill="#4f8cff" />
        </svg>
        <p className="text-sm text-soft">Waking up the brain</p>
      </div>
    </motion.div>
  );
}
