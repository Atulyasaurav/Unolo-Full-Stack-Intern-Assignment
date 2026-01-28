import { Outlet, Link, useLocation } from 'react-router-dom';

function Layout({ user, onLogout }) {
    console.log("layout");
    const location = useLocation();

    // 1. Common Items (Jo sabko dikhenge)
    let navItems = [
        { path: '/dashboard', label: 'Dashboard' }
    ];

    // 2. Role-Based Items Add karo
    if (user.role === 'employee') {
        // Employee ko Check-in aur khud ki History dikhni chahiye
        navItems.push(
            { path: '/checkin', label: 'Check In' },
            { path: '/history', label: 'My History' }
        );
    } else if (user.role === 'manager') {
        // Manager ko Check-in ki zarurat nahi, usse Reports dikhni chahiye
        navItems.push(
            { path: '/reports', label: 'Team Reports 📊' }
        );
    }

    return (
        <div className="min-h-screen bg-gray-100">
            {/* Header */}
            <header className="bg-white shadow">
                <div className="max-w-7xl mx-auto px-4 py-4 flex justify-between items-center">
                    <div className="flex items-center space-x-8">
                        <h1 className="text-xl font-bold text-blue-600">Unolo Tracker</h1>

                        {/* Dynamic Navigation Menu */}
                        <nav className="flex space-x-4">
                            {navItems.map((item) => (
                                <Link
                                    key={item.path}
                                    to={item.path}
                                    className={`px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                                        location.pathname === item.path
                                            ? 'bg-blue-100 text-blue-700'
                                            : 'text-gray-600 hover:bg-gray-100'
                                    }`}
                                >
                                    {item.label}
                                </Link>
                            ))}
                        </nav>
                    </div>

                    {/* User Profile & Logout */}
                    <div className="flex items-center space-x-4">
                        <div className="text-right hidden sm:block">
                            <div className="text-sm font-medium text-gray-800">{user.name}</div>
                            <div className="text-xs text-gray-500 capitalize">{user.role}</div>
                        </div>
                        <button
                            onClick={onLogout}
                            className="px-4 py-2 text-sm text-red-600 hover:bg-red-50 rounded-md border border-transparent hover:border-red-100 transition-all"
                        >
                            Logout
                        </button>
                    </div>
                </div>
            </header>

            {/* Main Content Area */}
            <main className="max-w-7xl mx-auto px-4 py-6">
                <Outlet />
            </main>
        </div>
    );
}

export default Layout;