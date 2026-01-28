import { useState, useEffect, useMemo } from 'react';
import api from '../utils/api';

/**
 * Pure Utility: Calculate distance in KM using Haversine formula
 * (Kept outside component to avoid re-creation on render)
 */
const calculateDistance = (lat1, lon1, lat2, lon2) => {
    const toRadians = (value) => (value * Math.PI) / 180;
    const earthRadiusKm = 6371;

    const latitudeDifference = toRadians(lat2 - lat1);
    const longitudeDifference = toRadians(lon2 - lon1);

    const squareHalfChord = Math.sin(latitudeDifference / 2) * Math.sin(latitudeDifference / 2) +
        Math.cos(toRadians(lat1)) * Math.cos(toRadians(lat2)) *
        Math.sin(longitudeDifference / 2) * Math.sin(longitudeDifference / 2);

    const angularDistance = 2 * Math.atan2(Math.sqrt(squareHalfChord), Math.sqrt(1 - squareHalfChord));

    return earthRadiusKm * angularDistance;
};

function CheckIn({ user }) {
    console.log("CheckIn")
    // Data States
    const [clients, setClients] = useState([]);
    const [selectedClient, setSelectedClient] = useState('');
    const [notes, setNotes] = useState('');
    const [activeCheckin, setActiveCheckin] = useState(null);

    // Location State
    const [location, setLocation] = useState(null);
    const [locationError, setLocationError] = useState('');

    // UI States
    const [message, setMessage] = useState('');
    const [warning, setWarning] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    // Initial Data Loading
    useEffect(() => {
        fetchClients();
        getLocation();
        checkActiveSession();
    }, []);

    // ✅ OPTIMIZED: Live Distance Calculation (No extra re-renders)
    const liveDistance = useMemo(() => {
        if (selectedClient && location && clients.length > 0) {
            // loose comparison (==) used because select value might be string while ID is number
            const clientData = clients.find(c => c.id == selectedClient);

            if (clientData && clientData.latitude && clientData.longitude) {
                const calculatedDist = calculateDistance(
                    location.latitude,
                    location.longitude,
                    parseFloat(clientData.latitude),
                    parseFloat(clientData.longitude)
                );
                return calculatedDist.toFixed(2); // Returns string "0.45"
            }
        }
        return null;
    }, [selectedClient, location, clients]);

    // --- API Handlers ---

    const checkActiveSession = async () => {
        try {
            const response = await api.get('/checkin/active');
            if (response.data.success && response.data.data) {
                setActiveCheckin(response.data.data);
            }
        } catch (err) {
            // Silent fail is acceptable here (user just won't see active session if network fails)
        }
    };

    const fetchClients = async () => {
        try {
            const response = await api.get('/checkin/clients');
            if (response.data.success) setClients(response.data.data);
        } catch (err) {
            setError('Failed to load clients list.');
        }
    };

    const getLocation = () => {
        if (!navigator.geolocation) {
            setLocationError('Geolocation is not supported by your browser.');
            return;
        }
        navigator.geolocation.getCurrentPosition(
            (position) => {
                setLocation({
                    latitude: position.coords.latitude,
                    longitude: position.coords.longitude
                });
                setLocationError(''); // Clear error if location found later
            },
            () => setLocationError('Please enable GPS location to check in.')
        );
    };

    // --- Form Actions ---

    const handleCheckIn = async (e) => {
        e.preventDefault();
        setLoading(true);
        setError('');
        setMessage('');
        setWarning('');

        if (!location) {
            setError('Location is required. Please enable GPS.');
            setLoading(false);
            return;
        }

        try {
            const response = await api.post('/checkin', {
                client_id: selectedClient,
                notes,
                latitude: location.latitude,
                longitude: location.longitude
            });

            if (response.data.success) {
                setMessage(response.data.data.message);
                if (response.data.data.warning) {
                    setWarning(response.data.data.warning);
                }
                // Refresh active session to switch UI view
                checkActiveSession();
            }
        } catch (err) {
            setError(err.response?.data?.message || 'Check-in failed. Please try again.');
        } finally {
            setLoading(false);
        }
    };

    const handleCheckOut = async () => {
        setLoading(true);
        setError('');
        try {
            const response = await api.put('/checkin/checkout');
            if (response.data.success) {
                setMessage('Checked out successfully!');
                // Reset States
                setActiveCheckin(null);
                setWarning('');
                setSelectedClient('');
                setNotes('');
            }
        } catch (err) {
            setError(err.response?.data?.message || 'Checkout failed.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="max-w-md mx-auto bg-white rounded-lg shadow-md p-6">
            <h2 className="text-2xl font-bold mb-6 text-gray-800">
                {activeCheckin ? 'Current Session' : 'New Check-in'}
            </h2>

            {/* --- Notifications Area --- */}
            {error && <div className="bg-red-100 text-red-700 p-3 rounded mb-4 text-sm">{error}</div>}
            {locationError && <div className="bg-yellow-100 text-yellow-700 p-3 rounded mb-4 text-sm">{locationError}</div>}
            {message && <div className="bg-green-100 text-green-700 p-3 rounded mb-4 text-sm">{message}</div>}

            {warning && (
                <div className="bg-orange-100 border-l-4 border-orange-500 text-orange-700 p-4 mb-4 text-sm">
                    <p className="font-bold">Warning</p>
                    <p>{warning}</p>
                </div>
            )}

            {/* --- Conditional View --- */}

            {activeCheckin ? (
                // ✅ VIEW 1: ACTIVE SESSION (Checkout)
                <div className="text-center space-y-6">
                    <div className="bg-blue-50 p-6 rounded-lg border border-blue-200">
                        <p className="text-gray-500 text-xs uppercase font-bold tracking-wide">Currently at</p>
                        <p className="text-2xl font-bold text-blue-800 mt-1">{activeCheckin.client_name}</p>
                        <p className="text-gray-600 mt-2 text-sm">
                            Checked in since: {new Date(activeCheckin.checkin_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </p>
                    </div>

                    <button
                        onClick={handleCheckOut}
                        disabled={loading}
                        className="w-full bg-red-600 text-white py-3 rounded-lg font-semibold hover:bg-red-700 shadow-lg transition-all disabled:opacity-50"
                    >
                        {loading ? 'Processing...' : 'Check Out Now'}
                    </button>
                </div>
            ) : (
                // 📝 VIEW 2: CHECK-IN FORM
                <form onSubmit={handleCheckIn}>
                    <div className="mb-4">
                        <label className="block text-gray-700 mb-2 font-medium">Select Client</label>
                        <select
                            value={selectedClient}
                            onChange={(e) => setSelectedClient(e.target.value)}
                            className="w-full border border-gray-300 p-2 rounded focus:ring-2 focus:ring-blue-500 outline-none"
                            required
                        >
                            <option value="">-- Choose Client --</option>
                            {clients.map(client => (
                                <option key={client.id} value={client.id}>{client.name}</option>
                            ))}
                        </select>

                        {/* LIVE DISTANCE INDICATOR */}
                        {liveDistance !== null && (
                            <div className={`mt-3 text-sm p-3 rounded flex items-center justify-between border ${
                                parseFloat(liveDistance) > 0.5
                                    ? 'bg-orange-50 border-orange-200 text-orange-800'
                                    : 'bg-green-50 border-green-200 text-green-800'
                            }`}>
                                <span className="font-semibold flex items-center gap-2">
                                    📍 Distance: {liveDistance} km
                                </span>
                                {parseFloat(liveDistance) > 0.5 ? (
                                    <span className="text-xs bg-orange-200 text-orange-800 px-2 py-1 rounded-full font-bold">Far Location</span>
                                ) : (
                                    <span className="text-xs bg-green-200 text-green-800 px-2 py-1 rounded-full font-bold">Good Range</span>
                                )}
                            </div>
                        )}
                    </div>

                    <div className="mb-4">
                        <label className="block text-gray-700 mb-2 font-medium">Notes (Optional)</label>
                        <textarea
                            value={notes}
                            onChange={(e) => setNotes(e.target.value)}
                            className="w-full border border-gray-300 p-2 rounded focus:ring-2 focus:ring-blue-500 outline-none"
                            rows="3"
                            placeholder="Any updates for the manager..."
                        ></textarea>
                    </div>

                    <div className="mb-6 text-sm">
                        {location ? (
                            <div className="text-green-600 flex items-center gap-2 bg-green-50 p-2 rounded border border-green-100">
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"></path><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"></path></svg>
                                <span>Location Acquired</span>
                                <span className="text-xs text-gray-500 ml-auto font-mono">
                                    {location.latitude.toFixed(4)}, {location.longitude.toFixed(4)}
                                </span>
                            </div>
                        ) : (
                            <div className="text-gray-500 flex items-center gap-2 p-2">
                                <span className="animate-spin h-4 w-4 border-2 border-gray-500 border-t-transparent rounded-full"></span>
                                <span>Acquiring GPS location...</span>
                            </div>
                        )}
                    </div>

                    <button
                        type="submit"
                        disabled={loading || !location}
                        className="w-full bg-blue-600 text-white py-2.5 rounded-lg font-semibold hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors shadow-sm"
                    >
                        {loading ? 'Checking In...' : 'Confirm Check-In'}
                    </button>
                </form>
            )}
        </div>
    );
}

export default CheckIn;