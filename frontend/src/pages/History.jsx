import { useState, useEffect, useMemo, useCallback } from 'react';
import api from '../utils/api';

// --- 🛠️ Pure Helper Functions (Outside Component) ---

const formatDate = (dateString) => {
    if (!dateString) return '-';
    return new Date(dateString).toLocaleDateString(undefined, {
        year: 'numeric', month: 'short', day: 'numeric'
    });
};

const formatTime = (dateString) => {
    if (!dateString) return '-';
    return new Date(dateString).toLocaleTimeString(undefined, {
        hour: '2-digit', minute: '2-digit'
    });
};

const calculateDuration = (start, end) => {
    if (!end) return 'Active';
    const startTime = new Date(start);
    const endTime = new Date(end);
    const hours = (endTime - startTime) / (1000 * 60 * 60);
    return `${hours.toFixed(1)}h`;
};

// --- ⚛️ Main Component ---

function History() {
    console.log("history")
    // Data State
    const [checkins, setCheckins] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    // Filter State
    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');

    /**
     * Fetch History Data
     * Accepts optional overrides to handle "Clear Filter" immediately
     */
    const fetchHistory = useCallback(async (overrideStart, overrideEnd) => {
        setLoading(true);
        setError('');

        try {
            // Determine effective dates: Use override if provided, otherwise use State
            const effectiveStart = overrideStart !== undefined ? overrideStart : startDate;
            const effectiveEnd = overrideEnd !== undefined ? overrideEnd : endDate;

            const params = new URLSearchParams();
            if (effectiveStart) params.append('start_date', effectiveStart);
            if (effectiveEnd) params.append('end_date', effectiveEnd);

            // Construct URL
            const url = `checkin/history?${params.toString()}`;

            const response = await api.get(url);

            if (response.data.success) {
                setCheckins(response.data.data);
            }
        } catch (err) {
            console.error(err);
            setError('Failed to load check-in history.');
        } finally {
            setLoading(false);
        }
    }, [startDate, endDate]); // Dependencies

    // Initial Load
    useEffect(() => {
        fetchHistory();
    }, []); // Run once on mount

    // 🧠 MEMOIZED STATS: Calculates only when 'checkins' array changes
    const stats = useMemo(() => {
        if (!checkins || checkins.length === 0) return { count: 0, hours: 0 };

        const totalHours = checkins.reduce((total, item) => {
            if (item.checkout_time) {
                const start = new Date(item.checkin_time);
                const end = new Date(item.checkout_time);
                return total + (end - start);
            }
            return total;
        }, 0);

        // Convert ms to hours
        return {
            count: checkins.length,
            hours: (totalHours / (1000 * 60 * 60)).toFixed(1)
        };
    }, [checkins]);

    // Handlers
    const handleFilterSubmit = (e) => {
        e.preventDefault();
        fetchHistory();
    };

    const handleClearFilters = () => {
        setStartDate('');
        setEndDate('');
        // Pass empty strings to fetch immediately without waiting for state update
        fetchHistory('', '');
    };

    // --- Renders ---

    if (loading && !checkins.length) {
        return (
            <div className="flex justify-center items-center h-64">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
            </div>
        );
    }

    if (error) {
        return (
            <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg shadow-sm">
                {error}
            </div>
        );
    }

    return (
        <div className="max-w-6xl mx-auto">
            <h2 className="text-2xl font-bold mb-6 text-gray-800">Check-in History</h2>

            {/* 🔍 Filter Section */}
            <div className="bg-white rounded-lg shadow-sm border border-gray-100 p-5 mb-6">
                <form onSubmit={handleFilterSubmit} className="flex flex-col sm:flex-row gap-4 items-end">
                    <div className="w-full sm:w-auto">
                        <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Start Date</label>
                        <input
                            type="date"
                            value={startDate}
                            onChange={(e) => setStartDate(e.target.value)}
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 outline-none"
                        />
                    </div>
                    <div className="w-full sm:w-auto">
                        <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">End Date</label>
                        <input
                            type="date"
                            value={endDate}
                            onChange={(e) => setEndDate(e.target.value)}
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 outline-none"
                        />
                    </div>
                    <div className="flex gap-2 w-full sm:w-auto">
                        <button
                            type="submit"
                            disabled={loading}
                            className="flex-1 sm:flex-none px-6 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors font-medium shadow-sm"
                        >
                            {loading ? '...' : 'Filter'}
                        </button>
                        <button
                            type="button"
                            onClick={handleClearFilters}
                            className="flex-1 sm:flex-none px-4 py-2 bg-white border border-gray-300 text-gray-700 rounded-md hover:bg-gray-50 transition-colors"
                        >
                            Clear
                        </button>
                    </div>
                </form>
            </div>

            {/* 📊 Stats Summary */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
                <div className="bg-white p-5 rounded-lg shadow-sm border border-blue-100 flex items-center justify-between">
                    <div>
                        <p className="text-sm text-gray-500 font-medium">Total Check-ins</p>
                        <p className="text-3xl font-bold text-blue-600 mt-1">{stats.count}</p>
                    </div>
                    <div className="bg-blue-50 p-3 rounded-full text-blue-600">
                        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"></path><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"></path></svg>
                    </div>
                </div>
                <div className="bg-white p-5 rounded-lg shadow-sm border border-green-100 flex items-center justify-between">
                    <div>
                        <p className="text-sm text-gray-500 font-medium">Total Hours Worked</p>
                        <p className="text-3xl font-bold text-green-600 mt-1">{stats.hours}</p>
                    </div>
                    <div className="bg-green-50 p-3 rounded-full text-green-600">
                        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
                    </div>
                </div>
            </div>

            {/* 📝 Data Table */}
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
                {checkins.length > 0 ? (
                    <div className="overflow-x-auto">
                        <table className="w-full whitespace-nowrap">
                            <thead className="bg-gray-50 border-b border-gray-200">
                            <tr>
                                {['Date', 'Client', 'Check-in', 'Distance', 'Check-out', 'Duration', 'Notes'].map(header => (
                                    <th key={header} className="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">
                                        {header}
                                    </th>
                                ))}
                            </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-200">
                            {checkins.map((item) => (
                                <tr key={item.id} className="hover:bg-gray-50 transition-colors">
                                    <td className="px-6 py-4 text-sm text-gray-900 font-medium">
                                        {formatDate(item.checkin_time)}
                                    </td>
                                    <td className="px-6 py-4">
                                        <div className="text-sm font-medium text-gray-900">{item.client_name}</div>
                                        <div className="text-xs text-gray-500 truncate max-w-[200px]">{item.client_address}</div>
                                    </td>
                                    <td className="px-6 py-4 text-sm text-gray-500 font-mono">
                                        {formatTime(item.checkin_time)}
                                    </td>
                                    <td className="px-6 py-4">
                                        {item.distance_from_client ? (
                                            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                                                parseFloat(item.distance_from_client) > 0.5
                                                    ? 'bg-orange-100 text-orange-800'
                                                    : 'bg-green-100 text-green-800'
                                            }`}>
                                                    {item.distance_from_client} km
                                                </span>
                                        ) : (
                                            <span className="text-gray-400">-</span>
                                        )}
                                    </td>
                                    <td className="px-6 py-4 text-sm text-gray-500 font-mono">
                                        {formatTime(item.checkout_time)}
                                    </td>
                                    <td className="px-6 py-4">
                                            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-medium ${
                                                !item.checkout_time ? 'bg-blue-100 text-blue-800 animate-pulse' : 'bg-gray-100 text-gray-800'
                                            }`}>
                                                {calculateDuration(item.checkin_time, item.checkout_time)}
                                            </span>
                                    </td>
                                    <td className="px-6 py-4 text-sm text-gray-500 italic max-w-xs truncate">
                                        {item.notes || '-'}
                                    </td>
                                </tr>
                            ))}
                            </tbody>
                        </table>
                    </div>
                ) : (
                    <div className="flex flex-col items-center justify-center py-12 text-center">
                        <div className="bg-gray-100 p-4 rounded-full mb-3">
                            <svg className="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"></path></svg>
                        </div>
                        <h3 className="text-gray-900 font-medium">No records found</h3>
                        <p className="text-gray-500 text-sm mt-1">Try adjusting the filters or check in to see history.</p>
                    </div>
                )}
            </div>
        </div>
    );
}

export default History;