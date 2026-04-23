export default function Footer() {
  return (
    <footer className="bg-gray-900 text-white mt-20 py-10">

      <div className="max-w-6xl mx-auto px-6 text-center">

        <h2 className="text-xl font-bold">
          DhumalDecorator
        </h2>

        <p className="text-gray-400 mt-2">
          Professional event decoration services for weddings, birthdays and more.
        </p>

        {/* LINKS */}
        <div className="flex justify-center gap-6 mt-6 text-sm">
          <a href="#" className="hover:text-pink-400">Home</a>
          <a href="#" className="hover:text-pink-400">Packages</a>
          <a href="#" className="hover:text-pink-400">Contact</a>
          <a href="#" className="hover:text-pink-400">Bookings</a>
        </div>

        {/* COPYRIGHT */}
        <p className="text-gray-500 text-xs mt-6">
          © 2026 DhumalDecorator. All rights reserved.
        </p>

      </div>

    </footer>
  );
}