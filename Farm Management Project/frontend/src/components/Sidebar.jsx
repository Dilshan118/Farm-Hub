import React from "react";
import { Link } from 'react-router-dom'

const DEFAULT_ITEMS = [
  { label: "Dashboard", value: "Dashboard" },
  { label: "Drivers", value: "Drivers" }
];

export default function Sidebar({ active, onNavigate, items = DEFAULT_ITEMS }) {
  return (
    <aside className="sidebar">
      <div className="brand">
        <span className="logo" />
        <span>FarmHub Admin</span>
      </div>
      <nav className="nav">
        {items.map(({ label, value }) => {
          // derive a route for this nav item
          const to = value === 'Drivers' ? '/drivers' : value === 'Orders' ? '/orders' : '/'
          return (
            <Link key={value} to={to} className={active === value ? 'active nav-link' : 'nav-link'} onClick={() => onNavigate?.(value)}>
              {label}
            </Link>
          )
        })}
      </nav>
      <div className="sidebar-footer">© {new Date().getFullYear()} FarmHub</div>
    </aside>
  );
}
