import "dotenv/config";
import { getCollections } from "../config/db.js";

const DAY = 24 * 60 * 60 * 1000;

const OWNER = {
  name: "Demo Owner",
  email: "demo.owner@example.com",
  image: null,
};

const TERMS =
  "NID copy required at pickup. Renter is responsible for damage. Late returns are charged per extra period.";

const ITEMS = [
  { name: "Sony A7 III Mirrorless Camera Kit", category: "Photography Equipment", location: "Agrabad, Chattogram", rentalPrice: 4500, rentalType: "Daily", availableQuantity: 3, condition: "Excellent", brand: "Sony", model: "ILCE-7M3", image: "/images/collage-camera.jpg", status: "approved", description: "Full-frame 24.2 MP camera with 4K video, 28-70mm lens, two batteries and a carry bag." },
  { name: "Cummins 30 KVA Generator", category: "Event Equipment", location: "Halishahar, Chattogram", rentalPrice: 8500, rentalType: "Daily", availableQuantity: 2, condition: "Good", brand: "Cummins", model: "C30D5", image: "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcR0LKenQWQ4kYHkLdo1ZgXxkN22s5cPPZgFd_hbF1b8VQ&s=10", status: "approved", description: "Silent diesel generator for weddings, concerts and construction sites. Fuel not included." },
  { name: "Kubota U17 Mini Excavator", category: "Construction Equipment", location: "Patenga, Chattogram", rentalPrice: 18000, rentalType: "Daily", availableQuantity: 1, condition: "Good", brand: "Kubota", model: "U17", image: "/images/collage-excavator.jpg", status: "approved", description: "Compact 1.7-tonne excavator for trenching and small foundation work." },
  { name: "Yamaha DXR12 Sound System", category: "Event Equipment", location: "GEC Circle, Chattogram", rentalPrice: 9000, rentalType: "Daily", availableQuantity: 4, condition: "Excellent", brand: "Yamaha", model: "DXR12", image: "/images/collage-sound.jpg", status: "approved", description: "Powered 12-inch speaker pair with stands and cables for events up to 300 guests." },
  { name: "Kubota PT-80 Power Tiller", category: "Agriculture Equipment", location: "Hathazari, Chattogram", rentalPrice: 2200, rentalType: "Daily", availableQuantity: 0, condition: "Good", brand: "Kubota", model: "PT-80", image: null, status: "approved", description: "Reliable power tiller for seasonal land preparation with a standard blade set." },
  { name: "Meta Quest 3 VR Headset", category: "Electronics", location: "Nasirabad, Chattogram", rentalPrice: 5000, rentalType: "Weekly", availableQuantity: 5, condition: "Excellent", brand: "Meta", model: "Quest 3", image: null, status: "approved", description: "Standalone mixed-reality headset with two controllers for demos and training." },
  { name: "DJI Mavic 3 Classic Drone", category: "Photography Equipment", location: "Khulshi, Chattogram", rentalPrice: 6000, rentalType: "Daily", availableQuantity: 2, condition: "Excellent", brand: "DJI", model: "Mavic 3 Classic", image: null, status: "approved", description: "Hasselblad camera drone with long flight time, two batteries and a hard case." },
  { name: "Toyota HiAce Covered Van", category: "Vehicles & Transportation", location: "Chawkbazar, Chattogram", rentalPrice: 7000, rentalType: "Daily", availableQuantity: 2, condition: "Good", brand: "Toyota", model: "HiAce", image: null, status: "approved", description: "Covered van for goods transport within the city and nearby districts, driver included." },
  { name: "Lutian LT-350 Concrete Mixer", category: "Construction Equipment", location: "Sholoshahar, Chattogram", rentalPrice: 1800, rentalType: "Daily", availableQuantity: 4, condition: "Good", brand: "Lutian", model: "LT-350", image: null, status: "pending", description: "Electric drum concrete mixer for small and medium building jobs." },
  { name: "Epson EH-TW750 Projector", category: "Electronics", location: "Pahartali, Chattogram", rentalPrice: 3000, rentalType: "Daily", availableQuantity: 3, condition: "Good", brand: "Epson", model: "EH-TW750", image: null, status: "pending", description: "Full HD 3400-lumen projector with HDMI and wireless casting." },
  { name: "Shamiana Tent (100 Guests)", category: "Event Equipment", location: "Bakalia, Chattogram", rentalPrice: 6000, rentalType: "Daily", availableQuantity: 2, condition: "Fair", brand: "Custom", model: "100-Guest", image: null, status: "rejected", description: "Weather-resistant tent with poles and flooring for outdoor events." },
];

async function run() {
  const { equipment } = await getCollections();

  // শুধু ডেমো ডকুমেন্ট মোছে, আসল ডেটায় হাত দেয় না
  const removed = await equipment.deleteMany({ isDemo: true });
  console.log(`Removed ${removed.deletedCount} demo documents`);

  if (process.argv.includes("--clear")) {
    process.exit(0);
  }

  const now = Date.now();
  const docs = ITEMS.map((item, index) => ({
    ...item,
    terms: TERMS,
    owner: OWNER,
    isDemo: true,
    createdAt: new Date(now - index * DAY),
    updatedAt: new Date(now - index * DAY),
  }));

  const result = await equipment.insertMany(docs);
  console.log(`Seeded ${result.insertedCount} demo equipment documents`);
  process.exit(0);
}

run().catch((error) => {
  console.error("Seeding failed:", error);
  process.exit(1);
});