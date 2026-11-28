import React from "react";
import CottonLogo from "./CottonLogo";

const LANG_OPTIONS = [
  {
    code: "en",
    label: "English",
    native: "English",
    sub: "Continue in English",
    flag: "🇮🇳",
    color: "#196338",
    bg: "#eaf6ee",
  },
  {
    code: "hi",
    label: "हिन्दी",
    native: "हिन्दी",
    sub: "हिन्दी में जारी रखें",
    flag: "🌾",
    color: "#7c3d12",
    bg: "#fef3c7",
  },
  {
    code: "mr",
    label: "मराठी",
    native: "मराठी",
    sub: "मराठीत सुरू ठेवा",
    flag: "🌱",
    color: "#1e40af",
    bg: "#eff6ff",
  },
];

export default function LanguageSelectScreen({ onSelect }) {
  return (
    <div className="lang-select-screen">
      <div className="lang-select-screen-inner">
        {/* Logo + app name */}
        <div className="lang-select-brand">
          <div className="lang-select-logo-wrap">
            <CottonLogo size={52} />
          </div>
          <h1 className="lang-select-app-name">KrushiHishob</h1>
          <p className="lang-select-tagline">Cotton Picking &amp; Payment Ledger</p>
          <p className="lang-select-tagline" style={{ fontSize: "0.82rem", opacity: 0.75, marginTop: 2 }}>
            कपास तुड़ाई हिशोब · कापूस वेचणी हिशोब
          </p>
        </div>

        {/* Language choice */}
        <div className="lang-select-prompt">
          <p className="lang-select-prompt-text">भाषा चुनें / भाषा निवडा / Choose Language</p>
        </div>

        <div className="lang-cards">
          {LANG_OPTIONS.map((l) => (
            <button
              key={l.code}
              type="button"
              className="lang-card"
              onClick={() => onSelect(l.code)}
              style={{ "--lang-color": l.color, "--lang-bg": l.bg }}
            >
              <span className="lang-card-flag">{l.flag}</span>
              <div className="lang-card-text">
                <span className="lang-card-name">{l.native}</span>
                <span className="lang-card-sub">{l.sub}</span>
              </div>
              <span className="lang-card-arrow">›</span>
            </button>
          ))}
        </div>

        <p className="lang-select-footer">
          Made with ❤️ for Indian Cotton Farmers
          <span className="screen-privacy-link"><a href="/privacy-policy">Privacy Policy</a></span>
        </p>
      </div>
    </div>
  );
}
