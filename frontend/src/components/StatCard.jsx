const StatCard = ({ title, value, colorClass, icon }) => (
    <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-100 flex items-center justify-between transition-transform hover:scale-[1.01]">
        <div>
            <h3 className="text-gray-500 text-xs font-bold uppercase tracking-wider">{title}</h3>
            <p className={`text-3xl font-bold mt-2 ${colorClass}`}>{value}</p>
        </div>
        {icon && (
            <div className={`p-3 rounded-full bg-opacity-10 ${colorClass.replace('text-', 'bg-')}`}>
                {icon}
            </div>
        )}
    </div>
);

export default StatCard;