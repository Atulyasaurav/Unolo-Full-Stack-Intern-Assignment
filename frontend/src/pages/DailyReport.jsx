import { useState, useEffect } from 'react';
import api from '../utils/api';

function DailyReport({ user }) {
    console.log("DailyReport");
    // Default Date: Aaj ki date (YYYY-MM-DD format mein)
    const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
    const [report, setReport] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    useEffect(() => {
        fetchReport();
    }, [date]); // Jab date change ho, report fetch karo

    const fetchReport = async () => {
        try {
            setLoading(true);
            setError('');
            // API Call
            const response = await api.get(`/reports/daily-summary?date=${date}`);

            if (response.data.success) {
                setReport(response.data.data);
            }
        } catch (err) {
            console.error(err);
            // Agar Manager nahi hai toh 403 aayega
            if (err.response && err.response.status === 403) {
                setError("Access Denied: You are not authorized to view reports.");
            } else {
                setError(err.response?.data?.message || 'Failed to load report');
            }
        } finally {
            setLoading(false);
        }
    };

    // Agar Manager nahi hai, toh pehle hi rok do
    if (user.role !== 'manager') {
        return (
            <div className="p-8 text-center text-red-600 bg-red-50 rounded-lg border border-red-200">
                Only Managers can view this page.
            </div>
        );
    }

    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center">
                <h2 className="text-2xl font-bold text-gray-800">Daily Team Summary</h2>

                {/* Date Picker Control */}
                <div className="flex items-center space-x-2">
                    <label className="text-sm font-medium text-gray-600">Date:</label>
                    <input
                        type="date"
                        value={date}
                        onChange={(e) => setDate(e.target.value)}
                        className="border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                </div>
            </div>

            {/* Error & Loading States */}
            {loading && <div className="text-center py-4 text-gray-500">Loading report...</div>}
            {error && <div className="bg-red-100 text-red-700 p-4 rounded-md">{error}</div>}

            {/*  Section 1: Top Cards (Summary) */}
            {!loading && report && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="bg-white p-4 rounded-lg shadow border-l-4 border-green-500">
                        <p className="text-sm text-gray-500 uppercase">Present</p>
                        <p className="text-2xl font-bold text-gray-800">{report.team_stats.total_present}</p>
                    </div>
                    <div className="bg-white p-4 rounded-lg shadow border-l-4 border-red-500">
                        <p className="text-sm text-gray-500 uppercase">Absent</p>
                        <p className="text-2xl font-bold text-gray-800">{report.team_stats.total_absent}</p>
                    </div>
                    <div className="bg-white p-4 rounded-lg shadow border-l-4 border-blue-500">
                        <p className="text-sm text-gray-500 uppercase">Total Hours</p>
                        <p className="text-2xl font-bold text-gray-800">{report.team_stats.total_hours} hrs</p>
                    </div>
                </div>
            )}

            {/*  Section 2: Employee Table */}
            {!loading && report && (
                <div className="bg-white rounded-lg shadow overflow-hidden">
                    <table className="min-w-full divide-y divide-gray-200">
                        <thead className="bg-gray-50">
                        <tr>
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Employee</th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Check-ins</th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Hours</th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Clients Visited</th>
                        </tr>
                        </thead>
                        <tbody className="bg-white divide-y divide-gray-200">
                        {report.employee_reports.length > 0 ? (
                            report.employee_reports.map((emp) => (
                                <tr key={emp.user_id} className="hover:bg-gray-50">
                                    <td className="px-6 py-4 whitespace-nowrap font-medium text-gray-900">
                                        {emp.name}
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap">
                                            <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${
                                                emp.status === 'Present' ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
                                            }`}>
                                                {emp.status}
                                            </span>
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                                        {emp.total_checkins}
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                                        {emp.total_hours}
                                    </td>
                                    <td className="px-6 py-4 text-sm text-gray-500">
                                        {emp.clients_visited.length > 0
                                            ? emp.clients_visited.join(', ')
                                            : <span className="text-gray-400">-</span>}
                                    </td>
                                </tr>
                            ))
                        ) : (
                            <tr>
                                <td colSpan="5" className="px-6 py-4 text-center text-gray-500">
                                    No employees found.
                                </td>
                            </tr>
                        )}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
}

export default DailyReport;