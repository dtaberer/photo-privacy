import React from "react";
import { FiShield, FiLock } from "react-icons/fi";

export function Header() {
  return (
    <header className="studio-header">
      <FiShield aria-hidden="true" />
      <h1>Photo Privacy <span>Scrubber</span></h1>
      <div><FiLock aria-hidden="true" /> On your device</div>
    </header>
  );
}

export default React.memo(Header);
