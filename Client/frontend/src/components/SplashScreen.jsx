import React, { useEffect, useState } from "react";
import "./SplashScreen.css";

const SplashScreen = ({ onComplete }) => {
  const [fadeOut, setFadeOut] = useState(false);

  useEffect(() => {
    // Start fading out after 1.5s
    const fadeTimer = setTimeout(() => {
      setFadeOut(true);
    }, 1500);

    // Call onComplete after 2s to unmount and render main app
    const completeTimer = setTimeout(() => {
      onComplete();
    }, 2000);

    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(completeTimer);
    };
  }, [onComplete]);

  return (
    <div className={`splash-container ${fadeOut ? "fade-out" : ""}`}>
      <div className="splash-content">
        <img 
          src="/skandax_int_logo.png" 
          alt="Company Logo" 
          className="splash-logo" 
        />
      </div>
      <div className="splash-footer">
        <span className="splash-from">from</span>
        <span className="splash-brand">Skandax Nexus</span>
      </div>
    </div>
  );
};

export default SplashScreen;
