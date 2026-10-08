import { useEffect, useState } from "react";
import { API, adminFetch } from "../api";

export default function Bookings() {
  const [bookings, setBookings] = useState([]);

  // ✅ Fetch bookings
  const fetchBookings = async () => {
    try {
      const res = await adminFetch(`${API}/bookings`);
      const data = await res.json();
      setBookings(data);
    } catch (err) {
      console.error("Error fetching bookings:", err);
    }
  };

  useEffect(() => {
    fetchBookings();
  }, []);

  // ✅ Delete booking
  const handleDelete = async (id) => {
    try {
      await adminFetch(`${API}/bookings/${id}`, {
        method: "DELETE",
      });

      alert("Deleted successfully");
      fetchBookings(); // refresh
    } catch (err) {
      console.error("Delete error:", err);
    }
  };

  return (
    <div className="p-6">
      <h2 className="text-2xl font-bold mb-4">Bookings</h2>

      <div className="bg-white shadow rounded-lg p-4">
        <table className="w-full text-center border">
          <thead>
            <tr className="bg-gray-200">
              <th>Name</th>
              <th>Contact</th>
              <th>Event</th>
              <th>Date</th>
              <th>Venue</th>
              <th>Guests</th>
              <th>Package</th>
              <th>Action</th>
            </tr>
          </thead>

          <tbody>
            {bookings.length === 0 ? (
              <tr>
                <td colSpan="8" className="py-4">
                  No bookings found
                </td>
              </tr>
            ) : (
              bookings.map((b) => (
                <tr key={b.id}>
                  <td>{b.name}</td>
                  <td>{b.contact}</td>
                  <td>{b.eventType}</td>
                  <td>{b.date}</td>
                  <td>{b.venue}</td>
                  <td>{b.guests}</td>
                  <td>{b.package}</td>
                  <td>
                    <button
                      onClick={() => handleDelete(b.id)}
                      className="bg-red-500 text-white px-3 py-1 rounded"
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
