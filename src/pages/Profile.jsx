import { useState } from "react";
import Sidebar from "../components/Sidebar";

export default function Profile() {
  const storedUser = JSON.parse(localStorage.getItem("user"));

  const [user, setUser] = useState(storedUser);
  const [editMode, setEditMode] = useState(false);

  const [formData, setFormData] = useState({
    name: user?.name || "",
    email: user?.email || "",
  });

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const handleSave = () => {
    localStorage.setItem("user", JSON.stringify(formData));
    setUser(formData);
    setEditMode(false);
  };

  return (
    <div className="min-h-screen bg-[#f3eef7] flex">

      <Sidebar active="profile" />

      <div className="flex-1 p-10">

        <div className="max-w-md mx-auto bg-white p-8 rounded-2xl shadow">

          {/* AVATAR */}
          <div className="flex flex-col items-center mb-4">
            <div className="w-16 h-16 bg-purple-500 text-white flex items-center justify-center rounded-full text-xl font-bold">
              {user?.name?.charAt(0)}
            </div>
          </div>

          <h2 className="text-xl font-semibold mb-4 text-center">
            My Profile
          </h2>

          {/* VIEW MODE */}
          {!editMode ? (
            <>
              <p className="mb-2">
                Name: {user?.name}
              </p>

              <p className="mb-4">
                Email: {user?.email}
              </p>

              <button
                onClick={() => setEditMode(true)}
                className="w-full bg-purple-500 text-white py-2 rounded-lg hover:bg-purple-600"
              >
                Edit Profile
              </button>
            </>
          ) : (
            <>
              {/* EDIT MODE */}
              <input
                type="text"
                name="name"
                value={formData.name}
                onChange={handleChange}
                placeholder="Enter name"
                className="w-full border p-2 rounded mb-3"
              />

              <input
                type="email"
                name="email"
                value={formData.email}
                onChange={handleChange}
                placeholder="Enter email"
                className="w-full border p-2 rounded mb-4"
              />

              <div className="flex gap-3">
                <button
                  onClick={handleSave}
                  className="flex-1 bg-green-500 text-white py-2 rounded-lg"
                >
                  Save
                </button>

                <button
                  onClick={() => setEditMode(false)}
                  className="flex-1 bg-gray-300 py-2 rounded-lg"
                >
                  Cancel
                </button>
              </div>
            </>
          )}

        </div>

      </div>
    </div>
  );
}