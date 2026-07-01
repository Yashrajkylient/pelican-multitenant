/** @type {import('tailwindcss').Config} */
import scrollbar from "tailwind-scrollbar";
module.exports = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}", "./app/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
      },
      colors: {
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
        popover: {
          DEFAULT: "hsl(var(--popover))",
          foreground: "hsl(var(--popover-foreground))",
        },
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        pelican: {
          orange: "hsl(var(--pelican-orange))",
          navy: "hsl(var(--pelican-navy))",
          text: "hsl(var(--pelican-text))",
          "orange-5": "hsl(var(--pelican-orange-5))",
          "orange-15": "hsl(var(--pelican-orange-15))",
          "orange-30": "hsl(var(--pelican-orange-30))",
          "orange-50": "hsl(var(--pelican-orange-50))",
          "orange-75": "hsl(var(--pelican-orange-75))",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        purple: {
          DEFAULT: "hsl(var(--purple))", // Pagination
          light: "hsl(var(--purple-light))", // Table Header
          lighter: "hsl(var(--purple-lighter))", // Row hover
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive))",
          foreground: "hsl(var(--destructive-foreground))",
        },
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        chart: {
          1: "hsl(var(--chart-1))",
          2: "hsl(var(--chart-2))",
          3: "hsl(var(--chart-3))",
          4: "hsl(var(--chart-4))",
          5: "hsl(var(--chart-5))",
        },
        sidebar: {
          DEFAULT: "hsl(var(--sidebar-background))",
          foreground: "hsl(var(--sidebar-foreground))",
          primary: "hsl(var(--sidebar-primary))",
          "primary-foreground": "hsl(var(--sidebar-primary-foreground))",
          accent: "hsl(var(--sidebar-accent))",
          "accent-foreground": "hsl(var(--sidebar-accent-foreground))",
          border: "hsl(var(--sidebar-border))",
          ring: "hsl(var(--sidebar-ring))",
        },
      },
      keyframes: {
        "accordion-down": {
          from: {
            height: "0",
          },
          to: {
            height: "var(--radix-accordion-content-height)",
          },
        },
        "accordion-up": {
          from: {
            height: "var(--radix-accordion-content-height)",
          },
          to: {
            height: "0",
          },
        },
      },
      animation: {
        "accordion-down": "accordion-down 0.2s ease-out",
        "accordion-up": "accordion-up 0.2s ease-out",
      },
      fontFamily: {
        outfit: ["Outfit", "sans-serif"],
        sans: ["var(--font-outfit)", "sans-serif"], // or merge both arrays if needed
      },
      fontSize: {
        "pelican-h1": ["1rem", { lineHeight: "1.4", fontWeight: "700" }], // 16px bold
        "pelican-h2": ["0.8125rem", { lineHeight: "1.4", fontWeight: "400" }], // 13px regular
        "pelican-body": ["0.625rem", { lineHeight: "1.5", fontWeight: "300" }], // 10px light
      },
    },
  },

  plugins: [scrollbar],
};
