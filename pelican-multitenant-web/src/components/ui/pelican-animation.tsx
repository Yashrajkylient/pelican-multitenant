import { motion } from "framer-motion";
interface PelicanProgressIndicatorProps {
  progress: number;
  isActive?: boolean;
}

const PelicanSVG = ({ className }: { className?: string }) => (
  <svg
    viewBox="0 0 40 32"
    className={className}
    fill="currentColor"
  >
    {/* Pelican body */}
    <ellipse cx="20" cy="20" rx="10" ry="7" className="text-white" />
    
    {/* Left wing */}
    <motion.path
      d="M10 18 Q5 12 8 8 Q12 10 16 16 Q14 20 10 18"
      className="text-white"
      animate={{
        d: [
          "M10 18 Q5 12 8 8 Q12 10 16 16 Q14 20 10 18",
          "M10 18 Q3 10 6 6 Q14 8 18 14 Q16 22 10 18",
          "M10 18 Q5 12 8 8 Q12 10 16 16 Q14 20 10 18"
        ]
      }}
      transition={{
        duration: 1.2,
        repeat: Infinity,
        ease: "easeInOut"
      }}
    />
    
    {/* Right wing */}
    <motion.path
      d="M30 18 Q35 12 32 8 Q28 10 24 16 Q26 20 30 18"
      className="text-white"
      animate={{
        d: [
          "M30 18 Q35 12 32 8 Q28 10 24 16 Q26 20 30 18",
          "M30 18 Q37 10 34 6 Q26 8 22 14 Q24 22 30 18",
          "M30 18 Q35 12 32 8 Q28 10 24 16 Q26 20 30 18"
        ]
      }}
      transition={{
        duration: 1.2,
        repeat: Infinity,
        ease: "easeInOut"
      }}
    />
    
    {/* Head */}
    <circle cx="28" cy="16" r="5" className="text-white" />
    
    {/* Beak */}
    <path d="M32 16 L38 17 L36 19 L32 18 Z" className="text-yellow-300" />
    
    {/* Eye */}
    <circle cx="29" cy="15" r="1" className="text-orange-600" />
    
    {/* Tail */}
    <path d="M10 22 Q6 24 5 20 Q8 19 10 22" className="text-white" />
  </svg>
);

export default function PelicanProgressIndicator({ progress, isActive = false }: PelicanProgressIndicatorProps) {
  // Ensure pelican is always visible, even at 0% progress
  const displayProgress = Math.max(progress, 5); // Minimum 5% to show pelican
  
  return (
    <div className="relative w-full h-2 bg-gray-200 dark:bg-gray-700 rounded-full overflow-visible">
      {/* Progress bar */}
      <motion.div
        className="h-full bg-gradient-to-r from-orange-400 to-orange-500 rounded-full relative"
        style={{ width: `${displayProgress}%` }}
        transition={{ duration: 0.5, ease: "easeOut" }}
      >
        {/* Pelican always at the tip of progress bar */}
        <motion.div
          className="absolute -top-4 -right-5 z-10"
          animate={{ 
            scale: isActive ? [1, 1.1, 1] : 1,
            y: isActive ? [0, -2, 0] : 0
          }}
          transition={{ 
            scale: { duration: 0.6, repeat: isActive ? 3 : 0, ease: "easeInOut" },
            y: { duration: 0.8, repeat: isActive ? 3 : 0, ease: "easeInOut" }
          }}
        >
          <div className="w-10 h-8 drop-shadow-md">
            <PelicanSVG className="w-full h-full" />
          </div>
          
          {/* Subtle glow effect when active */}
          {isActive && (
            <motion.div
              className="absolute inset-0 bg-orange-300 rounded-full blur-sm opacity-30"
              animate={{
                scale: [1, 1.5, 1],
                opacity: [0.3, 0.1, 0.3]
              }}
              transition={{
                duration: 1.5,
                repeat: 2,
                ease: "easeInOut"
              }}
            />
          )}
        </motion.div>
      </motion.div>
    </div>
  );
}