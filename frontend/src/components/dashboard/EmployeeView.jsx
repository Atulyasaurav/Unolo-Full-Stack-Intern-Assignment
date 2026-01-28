import StatCard from '../StatCard';

const EmployeeView = ({ stats }) => {
    return (
        <div className="animate-fade-in">
            <h2 className="text-2xl font-bold mb-6 text-gray-800">My Dashboard</h2>

            {/* Stats Grid */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
                <StatCard
                    title="Assigned Clients"
                    value={stats?.assigned_clients?.length || 0}
                    colorClass="text-blue-600"
                />
                <StatCard
                    title="This Week's Visits"
                    value={stats?.week_stats?.total_checkins || 0}
                    colorClass="text-green-600"
                />
                <StatCard
                    title="Today's Check-ins"
                    value={stats?.today_checkins?.length || 0}
                    colorClass="text-purple-600"
                />
            </div>

            {/* Client List */}
            <div className="bg-white rounded-lg shadow-sm border border-gray-200">
                <h3 className="text-sm font-bold uppercase tracking-wide text-gray-500 p-4 border-b bg-gray-50">My Assigned Clients</h3>
                <div className="p-4">
                    {stats?.assigned_clients?.length > 0 ? (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                            {stats.assigned_clients.map((client) => (
                                <div key={client.id} className="group border border-gray-200 rounded-lg p-4 hover:shadow-md hover:border-blue-300 transition-all bg-white">
                                    <div className="flex items-start justify-between">
                                        <div>
                                            <h4 className="font-semibold text-gray-800 group-hover:text-blue-600 transition-colors">{client.name}</h4>
                                            <p className="text-sm text-gray-500 mt-1 line-clamp-2">{client.address}</p>
                                        </div>
                                        <div className="bg-blue-50 p-2 rounded-full text-blue-500">
                                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4"></path></svg>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <p className="text-gray-500 italic">No clients assigned yet.</p>
                    )}
                </div>
            </div>
        </div>
    );
};

export default EmployeeView;