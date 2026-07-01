import React from "react";
import Image from "next/image";
import Link from "next/link";

export const OnBoardingLayout = ({ children }: { children: React.ReactNode }) => {
  const gradientStyle = {
    background: "linear-gradient(85.02deg, #100E42 0%, #1C1976 100%)",
  };

  return (
    <div className="min-h-screen bg-white flex">
      <div
        className="hidden lg:flex lg:w-[60%] text-white p-12 flex-col relative overflow-hidden"
        style={gradientStyle}
      >
        <div
          className="absolute -top-1/4 -left-16 w-1/2 h-1/2 bg-black bg-opacity-10 transform -rotate-45"
          style={{ filter: "blur(10px)" }}
        ></div>

        {/* Top section: Logo */}
        <div className="z-10 flex items-center">
          <Link href="/home">
            <Image
              src="/Logo/HorizontalBorder.png"
              alt="Pelican Logo"
              width={200}
              height={40}
              className="h-10 w-auto object-contain cursor-pointer"
            />
          </Link>
        </div>

        {/* Middle section: Grow to fill space and center content */}
        {/* Middle section: Grow to fill space and center content */}
        <div className="flex flex-col items-center justify-center absolute top-[36%]">
          <div className="relative">
            {/* SVG for the quotation marks to match the design */}

            <svg
              width="78"
              height="65"
              viewBox="0 0 78 65"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path
                d="M35.3911 8.645L21.5941 34.349L12.9001 36.806C13.9081 34.916 15.0421 33.404 16.3021 32.27C17.5621 31.01 19.0111 30.38 20.6491 30.38C24.3031 30.38 27.5791 31.892 30.4771 34.916C33.5011 37.814 35.0131 41.594 35.0131 46.256C35.0131 51.17 33.3121 55.391 29.9101 58.919C26.6341 62.447 22.5391 64.211 17.6251 64.211C12.9631 64.211 8.86806 62.51 5.34006 59.108C1.93806 55.58 0.237061 51.296 0.237061 46.256C0.237061 44.24 0.615061 41.909 1.37106 39.263C2.25306 36.617 3.82806 33.152 6.09606 28.868L21.2161 0.895996L35.3911 8.645ZM77.9161 8.645L64.1191 34.349L55.6141 36.806C56.4961 34.916 57.5671 33.404 58.8271 32.27C60.2131 31.01 61.6621 30.38 63.1741 30.38C66.8281 30.38 70.1671 31.892 73.1911 34.916C76.2151 37.814 77.7271 41.594 77.7271 46.256C77.7271 51.17 76.0261 55.391 72.6241 58.919C69.3481 62.447 65.2531 64.211 60.3391 64.211C55.6771 64.211 51.5821 62.51 48.0541 59.108C44.6521 55.58 42.9511 51.296 42.9511 46.256C42.9511 44.24 43.3291 41.909 44.0851 39.263C44.8411 36.617 46.3531 33.152 48.6211 28.868L63.9301 0.895996L77.9161 8.645Z"
                fill="white"
              />
            </svg>

            <p className="text-3xl font-bold mt-8 tracking-wider">YOUR WINGMAN</p>
            <p className="text-4xl font-light mt-6 italic">Make your business</p>
            <p className="text-6xl font-black text-white mt-1 tracking-tight">HASSLE-FREE</p>
            <p className="text-4xl font-light mt-4 italic">with Pelican</p>
          </div>
        </div>
      </div>

      {/* Right Panel (Form content) - Updated to 30% width and top-aligned */}
      <div className="w-full lg:w-[40%] flex justify-center p-6 sm:p-12 lg:pt-24">
        <div className="w-full max-w-md">{children}</div>
      </div>
    </div>
  );
};
