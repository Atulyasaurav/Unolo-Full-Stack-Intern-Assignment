import StatCard from '../StatCard';

const ManagerView = ({ stats }) => {
    return (
        <div className="animate-fade-in">
            <h2 className="text-2xl font-bold mb-6 text-gray-800">Manager Overview</h2>

            {/* Stats Grid */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
                <StatCard
                    title="Team Size"
                    value={stats?.team_size || 0}
                    colorClass="text-blue-600"
                    icon={<svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z"></path></svg>}
                />
                <StatCard
                    title="Active Check-ins"
                    value={stats?.active_checkins || 0}
                    colorClass="text-green-600"
                    icon={<svg className="w-6 h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>}
                />
                <StatCard
                    title="Today's Visits"
                    value={stats?.today_checkins?.length || 0}
                    colorClass="text-purple-600"
                    icon={<svg className="w-6 h-6 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"></path><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"></path></svg>}
                />
            </div>

            {/* Activity Table */}
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
                <h3 className="text-sm font-bold uppercase tracking-wide text-gray-500 p-4 border-b bg-gray-50">Today's Activity Feed</h3>
                <div className="overflow-x-auto">
                    {stats?.today_checkins?.length > 0 ? (
                        <table className="w-full whitespace-nowrap">
                            <thead className="bg-gray-50">
                            <tr className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">
                                <th className="px-6 py-3">Employee</th>
                                <th className="px-6 py-3">Client</th>
                                <th className="px-6 py-3">Time</th>
                                <th className="px-6 py-3">Status</th>
                            </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-200">
                            {stats.today_checkins.map((checkin) => (
                                <tr key={checkin.id} className="hover:bg-gray-50 transition-colors">
                                    <td className="px-6 py-4">
                                        <div className="font-medium text-gray-900">{checkin.employee_name}</div>
                                    </td>
                                    <td className="px-6 py-4 text-gray-600">{checkin.client_name}</td>
                                    <td className="px-6 py-4 text-gray-500 font-mono text-sm">
                                        {new Date(checkin.checkin_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                    </td>
                                    <td className="px-6 py-4">
                                            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                                                checkin.status === 'checked_in'
                                                    ? 'bg-green-100 text-green-800'
                                                    : 'bg-gray-100 text-gray-800'
                                            }`}>
                                                {checkin.status === 'checked_in' ? 'Active' : 'Completed'}
                                            </span>
                                    </td>
                                </tr>
                            ))}
                            </tbody>
                        </table>
                    ) : (
                        <div className="p-8 text-center text-gray-500 italic">No activity recorded today</div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default ManagerView;