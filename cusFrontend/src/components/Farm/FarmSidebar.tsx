import React from "react";
import { Link } from 'react-router-dom';

interface SidebarProps {
    active: string;
    onNavigate?: (val: string) => void;
    items?: { label: string; value: string }[];
}

const DEFAULT_ITEMS = [
    { label: "Overview", value: "Dashboard" },
    { label: "Orders", value: "Orders" },
    { label: "Drivers", value: "Drivers" }
];

export default function FarmSidebar({ active, onNavigate, items = DEFAULT_ITEMS }: SidebarProps) {
    return (
        <aside className="farm-sidebar">
            <div className="brand" style={{ marginBottom: 20 }}>
                <span className="logo" style={{ background: 'linear-gradient(135deg, var(--farm-primary), var(--farm-accent))', width: 24, height: 24, borderRadius: 6, display: 'inline-block' }} />
                <span style={{ fontSize: 18, fontWeight: 800, color: 'var(--farm-text)' }}>FarmHub Admin</span>
            </div>
            <nav className="farm-nav">
                {items.map(({ label, value }) => {
                    const to = value === 'Drivers' ? '/farm/admin/drivers' : value === 'Orders' ? '/farm/admin/orders' : '/farm/admin';
                    return (
                        <Link
                            key={value}
                            to={to}
                            style={{ textDecoration: 'none' }}
                            onClick={(e) => {
                                // if handled by parent state, prevent default? 
                                // AdminApp logic handles navigation via onNavigate usually, but Link updates URL.
                                // We'll let Link handle URL and parent sync via effect.
                                if (onNavigate) onNavigate(value);
                            }}
                        >
                            <button className={active === value ? 'active' : ''}>
                                {label}
                            </button>
                        </Link>
                    )
                })}
            </nav>
            <div className="sidebar-footer" style={{ marginTop: 'auto', fontSize: 12, color: 'var(--farm-muted)' }}>
                © {new Date().getFullYear()} FarmHub
            </div>
        </aside>
    );
}
