import { useState, useEffect } from 'react';
import api from '../utils/api';

// Import the sub-components
import ManagerView from '../components/dashboard/ManagerView';
import EmployeeView from '../components/dashboard/EmployeeView';

function Dashboard({ user }) {
    // console.log("Dashboard Rendered"); // Debug log (Optional)
    const [stats, setStats] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    useEffect(() => {
        const fetchDashboardData = async () => {
            try {
                // Determine endpoint based on role
                const endpoint = user.role === 'manager' ? '/dashboard/stats' : '/dashboard/employee';
                const response = await api.get(endpoint);

                if (response.data.success) {
                    setStats(response.data.data);
                }
            } catch (err) {
                console.error("Dashboard Error:", err);
                setError('Failed to load dashboard data.');
            } finally {
                setLoading(false);
            }
        };

        fetchDashboardData();
    }, [user.role]);

    if (loading) {
        return (
            <div className="flex justify-center items-center h-64">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
            </div>
        );
    }

    if (error) {
        return (
            <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg">
                {error}
            </div>
        );
    }

    // ✨ Clean Render Switch
    return user.role === 'manager'
        ? <ManagerView stats={stats} />
        : <EmployeeView stats={stats} />;
}

export default Dashboard;