"use client";

import dynamic from "next/dynamic";
import { useState, useMemo, useEffect } from "react";
import axiosInstance, { cachedGet } from "@/utils/axiosInstance";
import SearchBar, { LocationSearchResult } from "@/components/map/SearchBar";
import AnimalFilterChips, { AnimalChipItem } from "@/components/map/AnimalFilterChips";
import FilterDropdown from "@/components/map/FilterDropdown";
import type { AnimalCategoryOption } from "@/components/map/AnimalFilterDrawer";
import SpotCard from "@/components/map/SpotCard";
const SpotModal = dynamic(() => import("@/components/spotModal/SpotModal"), { ssr: false });
const AnimalFilterDrawer = dynamic(() => import("@/components/map/AnimalFilterDrawer"), { ssr: false });
const MobileSpotDrawer = dynamic(() => import("@/components/map/MobileSpotDrawer"), { ssr: false });
const SpotPhotoViewerModal = dynamic(() => import("@/components/map/SpotPhotoViewerModal"), { ssr: false });
import MapFloatingControls from "@/components/map/MapFloatingControls";
import { SpotPinData } from "@/components/MapComponent";
import MapHintBanner from "@/components/spotModal/MapHintBanner";
import { isAxiosError } from "axios";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";
import { useRouter } from "next/navigation";

import { MapSkeleton } from "@/components/ui/skeleton";

const MapComponent = dynamic(() => import("@/components/MapComponent"), {
  ssr: false,
  loading: () => <MapSkeleton />,
});


interface ExtendedAnimalOption extends AnimalCategoryOption {
  animalId?: number;
}

export default function Home() {
  const router = useRouter();
  const { user, setUser } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [spots, setSpots] = useState<SpotPinData[]>([]);
  const [showSpotCard, setShowSpotCard] = useState(false);
  const [selectedSpot, setSelectedSpot] = useState<SpotPinData | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [activeAnimal, setActiveAnimal] = useState("ALL");

  const [isFilterDrawerOpen, setIsFilterDrawerOpen] = useState(false);
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);

  const [photoViewerOpen, setPhotoViewerOpen] = useState(false);
  const [activePhotoList, setActivePhotoList] = useState<string[]>([]);
  const [initialPhotoIndex, setInitialPhotoIndex] = useState(0);

  const [zoomTrigger, setZoomTrigger] = useState<{
    type: "in" | "out";
    timestamp: number;
  } | null>(null);

  const [flyToTarget, setFlyToTarget] = useState<{
    lat: number;
    lng: number;
    name?: string;
    timestamp: number;
  } | null>(null);

  const [addSpotCoord, setAddSpotCoord] = useState<{
    lat: number;
    lng: number;
    address: string;
  } | null>(null);

  const [backendAnimals, setBackendAnimals] = useState<ExtendedAnimalOption[]>(
    [],
  );

  const [isSyncing, setIsSyncing] = useState(false);
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number; timestamp: number } | null>(null);
  const [mapCenter, setMapCenter] = useState<{ lat: number; lng: number } | null>(null);
  const [isLocating, setIsLocating] = useState(false);

  const setLocatedPoint = (lat: number, lng: number) => {
    const point = { lat, lng, timestamp: Date.now() };
    setUserLocation(point);
    setMapCenter({ lat, lng });
    try { sessionStorage.setItem("animal_spotting_ip_center_v1", JSON.stringify({ lat, lng })); } catch {}
  };

  useEffect(() => {
    let active = true;
    const loadIpFallback = async () => {
      try {
        const cached = sessionStorage.getItem("animal_spotting_ip_center_v1");
        if (cached) {
          const p = JSON.parse(cached);
          if (active && typeof p.lat === "number" && typeof p.lng === "number") {
            setUserLocation({ lat: p.lat, lng: p.lng, timestamp: Date.now() });
            return;
          }
        }
        const res = await fetch("https://ipapi.co/json/");
        if (!res.ok) return;
        const data = await res.json();
        if (active && typeof data.latitude === "number" && typeof data.longitude === "number") {
          setLocatedPoint(data.latitude, data.longitude);
        }
      } catch {}
    };

    (async () => {
      if (navigator.geolocation && navigator.permissions?.query) {
        try {
          const perm = await navigator.permissions.query({ name: "geolocation" });
          if (perm.state === "granted") {
            navigator.geolocation.getCurrentPosition(
              (pos) => active && setLocatedPoint(pos.coords.latitude, pos.coords.longitude),
              () => active && loadIpFallback(),
              { enableHighAccuracy: true, timeout: 6000, maximumAge: 60000 },
            );
            return;
          }
        } catch {}
      }
      loadIpFallback();
    })();
    return () => { active = false; };
  }, []);

  const handleLocateMe = () => {
    if (!navigator.geolocation) {
      toast.error("Geolocation is not supported on this browser.");
      return;
    }
    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocatedPoint(pos.coords.latitude, pos.coords.longitude);
        setIsLocating(false);
      },
      (err) => {
        toast.error(err.code === 1 ? "Please allow location access to locate you." : "Unable to retrieve your location.");
        setIsLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 },
    );
  };

  // แปลงข้อมูลดิบจาก Backend ให้ตรงกับ SpotPinData
  const mapRawSpotToPinData = (
    // ข้อมูลจาก bn
    raw: any,
    // Dictionary (animals, pinName)
    pinLookup: Record<string, string>,
  ): SpotPinData => {
    const lat = Number(raw.lat ?? raw.latitude ?? raw.spotLat);
    const lng = Number(raw.lng ?? raw.lon ?? raw.longitude ?? raw.spotLng);

    const categories = Array.isArray(raw.animals)
      ? raw.animals.map((a: any) =>
          (typeof a === "string" ? a : a.name || "animal").toLowerCase(),
        )
      : ["general"];

    const firstPin =
      raw.animals?.[0]?.animalImagePin ||
      pinLookup[categories[0]] ||
      "ph:question";

    const images = Array.isArray(raw.photos)
      ? raw.photos
          .map((p: any) => (typeof p === "string" ? p : p.photoUrl || p.url))
          .filter(Boolean)
      : [];

    // ดึงข้อมูลผู้โพสต์ (ถ้าตรงกับ user ที่ล็อกอินอยู่ ให้ใช้ข้อมูลจาก AuthContext สำรองหาก Backend ไม่ได้ส่ง avatar มา)
    const rawUser = raw.user || {};
    const isCurrentUser =
      user &&
      (rawUser.userId === user.userId || rawUser.username === user.username);

    const resolvedAvatar =
      rawUser.avatar ||
      rawUser.profileImage ||
      rawUser.profilePicture ||
      rawUser.avatarUrl ||
      rawUser.image ||
      raw.author?.avatar ||
      (isCurrentUser
        ? (user as any)?.avatar ||
          (user as any)?.profileImage ||
          (user as any)?.profilePicture ||
          (user as any)?.avatarUrl ||
          (user as any)?.image
        : "") ||
      "";

    return {
      id: String(raw.spotId || raw.id || Date.now()),
      title: raw.title || "Animal Spot",
      lat,
      lng,
      address: raw.address || "",
      description: raw.description || "",
      category: categories,
      pinName: firstPin,
      images,
      photoUrl: images[0] || "",
      createdAt: raw.createdAt || raw.created_at || "", 
      date: raw.date || "",
      author: {
        name:
          rawUser.username ||
          rawUser.name ||
          raw.author?.name ||
          (isCurrentUser
            ? (user as any)?.username || (user as any)?.name
            : "") ||
          "Spotter",
        avatar: resolvedAvatar,
      },
    };
  };

  useEffect(() => {
    // เอาไว้เช็คตอนเราเปลี่ยนหน้า ให้การทำงานเเบบ asynchronus ไม่ต้องเอามา update state
    let isMounted = true;
    setIsSyncing(true);
    const loadData = async () => {
      try {
        // 1. ดึงข้อมูลสัตว์และ animalImagePin จาก Backend (GET /api/animals)
        const animalRes = await cachedGet("/api/animals");
        const rawAnimals = animalRes.data?.data || animalRes.data || [];

        const formattedAnimals: ExtendedAnimalOption[] = rawAnimals.map(
          (item: any) => ({
            animalId: item.animalId,
            id: item.name.toLowerCase().trim(),
            name: item.name.toUpperCase(),
            pinName: item.animalImagePin || "ph:question",
          }),
        );

        // dictionary for pin
        const pinLookup: Record<string, string> = {};
        formattedAnimals.forEach((a) => {
          pinLookup[a.id] = a.pinName || "ph:question";
        });

        if (isMounted && formattedAnimals.length > 0) {
          setBackendAnimals(formattedAnimals);
        }

        // 2. ดึงข้อมูล Spots ทั้งหมด (GET /api/spots)
        const spotRes = await axiosInstance.get("/api/spots");
        const rawSpots = spotRes.data?.data || spotRes.data || [];
        console.log("rawSpotted: ", rawSpots);
        if (isMounted && Array.isArray(rawSpots) && rawSpots.length > 0) {
          const formattedSpots = rawSpots
            .map((raw: any) => mapRawSpotToPinData(raw, pinLookup))
            .filter((s) => !Number.isNaN(s.lat) && !Number.isNaN(s.lng));
          setSpots(formattedSpots);
          if (formattedSpots.length > 0) {
            setSelectedSpot(formattedSpots[0]);
            setShowSpotCard(true);
          }
        }
      } catch (err) {
        console.error("Failed to fetch map data:", err);
      } finally {
        if (isMounted) setIsSyncing(false);
      }
    };
    loadData();
    return () => {
      // ตอนที่เปลี่ยนหน้าก็จะเข้ามาเปลี่ยน isMounted return ก่อนเปลี่ยนหน้าทิ้ง
      isMounted = false;
    };
  }, []);

  // รายการหมวดหมู่สัตว์ที่เอาไปเเสดงเป็น badge
  const dynamicFilterChips: AnimalChipItem[] = useMemo(() => {
    const topAnimals: AnimalChipItem[] = backendAnimals
      .slice(0, 5)
      .map((a: any) => ({
        id: a.name,
        label: a.name.toUpperCase(),
        pinName: a.pinName,
      }));
    return [{ id: "ALL", label: "ALL" }, ...topAnimals];
  }, [backendAnimals]);

  // Map ชื่อสัตว์ -> รหัส pinName จาก Database สำหรับใช้แสดงไอคอนบนหมุดแผนที่
  const animalPinMap = useMemo(() => {
    const map: Record<string, string> = {};
    backendAnimals.forEach((a: any) => {
      const key = String(a.name || a.id || "")
        .trim()
        .toLowerCase();
      const pin = a.pinName || a.pin_name || a.icon;
      if (key && pin) {
        map[key] = pin;
      }
    });
    return map;
  }, [backendAnimals]);

  const filteredSpots = useMemo(() => {
    return spots
      .filter((spot) => {
        // เก็บ cat ใน spot ลงตัวเเปร
        const spotCats = Array.isArray(spot.category)
          ? spot.category.map((c) => c.toLowerCase())
          : [String(spot.category).toLowerCase()];

        // 1. Drawer Multi-select Filter
        if (selectedCategories.length > 0) {
          // return boolean มัน matches กับ ใน drawer ซักตัวมั้ย
          const matchesDrawer = selectedCategories.some((sel) =>
            spotCats.includes(sel.toLowerCase()),
          );
          if (!matchesDrawer) return false;
        }
        // 2. Chip Filter (e.g. "Cat", "Dog")
        if (activeAnimal !== "ALL") {
          // มัน match กับใน badge มั้ย
          const chipCat = activeAnimal.trim().toLowerCase();
          if (!spotCats.includes(chipCat)) return false;
        }

        // 3. Search query
        if (search.trim()) {
          const q = search.toLowerCase();
          const matchesTitle = spot.title.toLowerCase().includes(q);
          const matchesDesc = spot.description.toLowerCase().includes(q);
          const matchesAuthor = spot.author.name.toLowerCase().includes(q);
          if (!matchesTitle && !matchesDesc && !matchesAuthor) return false;
        }
        return true;
      })
      .map((spot) => {
        // เก็บ category ใน spots เป็น array
        const cats = Array.isArray(spot.category)
          ? spot.category
          : [spot.category];
        const filteredCats = cats.filter((cat) => {
          // cat ใน spot
          const lower = cat.toLowerCase();
          if (
            activeAnimal !== "ALL" &&
            // ไม่ตรงกับ badge filter
            lower !== activeAnimal.trim().toLowerCase()
          ) {
            return false;
          }
          if (
            selectedCategories.length > 0 &&
            // ถ้ามันไม่มีตัวไหนใน catspot ที่เท่ากับใน drawerCat เลยก้ false
            !selectedCategories.some((sel) => sel.toLowerCase() === lower)
          ) {
            return false;
          }
          return true;
        });
        return {
          // คืน spot ที่ตรงตาม filter เเละ 
          ...spot,
          category: filteredCats.length > 0 ? filteredCats : cats,
        };
      });
  }, [spots, search, activeAnimal, selectedCategories]);

  // ทำงานเมื่อ Double-click บนแผนที่เพื่อเปิด Modal สร้าง Spot
  const handleMapDoubleClick = (lat: number, lng: number, address: string) => {
    if (!user) {
      toast.error("Please log in before creating a spot.");
      router.push("/login");
      return;
    }
    setAddSpotCoord({ lat, lng, address });
    setIsOpen(true);
  };

  const handleSelectSpot = (spot: SpotPinData) => {
    setSelectedSpot(spot);
    setSelectedCategory(
      Array.isArray(spot.category) ? spot.category[0] : spot.category,
    );
    setShowSpotCard(true);
  };

  const handleSelectCategory = (category: string) => {
    setSelectedCategory(category);
    setShowSpotCard(true);
  };

  const handleOpenPhotoViewer = (photoUrl: string, index = 0) => {
    if (selectedSpot && selectedSpot.images.length > 0) {
      setActivePhotoList(selectedSpot.images);
      setInitialPhotoIndex(index);
    } else {
      setActivePhotoList([photoUrl]);
      setInitialPhotoIndex(0);
    }
    setPhotoViewerOpen(true);
  };

  const handleAddNewSpot = async (newSpotData: {
    lat: number;
    lng: number;
    address: string;
    title: string;
    description: string;
    date: Date;
    animals: any[];
    images: File[];
  }) => {
    const finalTitle = newSpotData.title
      ? newSpotData.title
      : newSpotData.animals.length > 0
        ? `${newSpotData.animals[0].name} Spot`
        : "New Animal Spot";

    const pinName =
      newSpotData.animals.length > 0
        ? newSpotData.animals[0].pinName ||
          animalPinMap[newSpotData.animals[0].name.toLowerCase()]
        : undefined;

    try {
      // ทยอยขอ Presigned URL และอัปโหลดรูปขึ้น R2 ทีละ 4 รูป
      const uploadedPhotoUrls: string[] = [];
      const batchSize = 4;

      for (let i = 0; i < newSpotData.images.length; i += batchSize) {
        const batch = newSpotData.images.slice(i, i + batchSize);

        const batchUrls = await Promise.all(
          batch.map(async (file) => {
            const presignRes = await axiosInstance.post(
              "/api/spots/presigned-url",
              {
                fileSize: file.size,
                fileType: file.type,
              },
            );
            const data = presignRes.data?.data;
            if (!data?.uploadUrl || !data?.publicUrl) {
              throw new Error("ไม่ได้รับ URL สำหรับอัปโหลดจากเซิร์ฟเวอร์");
            }

            const uploadRes = await fetch(data.uploadUrl, {
              method: "PUT",
              headers: {
                "Content-Type": file.type,
              },
              body: file,
            });

            if (!uploadRes.ok) {
              const errText = await uploadRes.text();
              console.error("R2 Upload Failed:", uploadRes.status, errText);
              throw new Error(
                `Failed to upload image to R2 (${uploadRes.status})`,
              );
            }
            return data.publicUrl as string;
          }),
        );

        uploadedPhotoUrls.push(...batchUrls);
      }

      // 2. เตรียมอาเรย์ของ animalId สำหรับส่งให้ Backend
      const mappedAnimals = newSpotData.animals
        .map((a: any) => {
          // เก็บเป็น object
          if (a.animalId) return { animalId: a.animalId };
          const found = backendAnimals.find(
            (ba) => ba.name.toLowerCase() === a.name.toLowerCase(),
          );
          return found?.animalId ? { animalId: found.animalId } : null;
        })
        // ตัดค่า null, undefined
        .filter(Boolean);

      // axios เเปลง obj ให้เปลี่ยนเป็น json.stringify เเล้วส่งไป bn เเปะ header Content-Type: application/json ให้พร้อม
      const response = await axiosInstance.post("/api/spots", {
        title: finalTitle,
        description: newSpotData.description,
        address: newSpotData.address,
        lat: newSpotData.lat,
        lng: newSpotData.lng,
        photoUrls: uploadedPhotoUrls,
        animals: mappedAnimals,
        date: newSpotData.date ? newSpotData.date.toISOString() : null,
      });
      // หากเราไม่มี axios ต้องเเปลง json กลับมาเป็น obj ผ่าน res.json ก่อน
      const rawCreated = response.data?.data || response.data;
      // format spots จาก bn เตรียมส่งไป pin
      const createdSpot = mapRawSpotToPinData(
        {
          ...rawCreated,
          photos: rawCreated.photos?.length
            ? rawCreated.photos
            : uploadedPhotoUrls,
          animals: newSpotData.animals,
          user: rawCreated.user || user,
        },
        animalPinMap,
      );
      setSpots((prev) => [{ ...createdSpot, pinName }, ...prev]);
      setSelectedSpot({ ...createdSpot, pinName });
      setShowSpotCard(true);
      toast.success(response.data?.message || "Spot created successfully!");
    } catch (err) {
      // error ผ่าน axios เป็น status ผ่าน bn
      if (isAxiosError(err) && err.response?.status === 401) {
        setUser(null);
        toast.error("Session expired. Please log in again.");
        throw err;
      }
      if (isAxiosError(err) && err.response?.data?.message) {
        toast.error(err.response.data.message);
      }
      // ถ้ามันเป็น error ที่มาจาก js เอง ไม่เกี่ยวกับ api
      else if (err instanceof Error && err.message.includes("R2")) {
        toast.error(
          "Image upload to Cloudflare R2 failed. Check CORS/R2 settings.",
        );
      } else {
        toast.error("Unable to save spot. Please check your connection.");
      }
      throw err;
    }
  };

  return (
    <main className="flex flex-1 flex-col h-full w-full relative overflow-hidden">
      {/* 1. Top Bar */}
        <div className="absolute top-4 left-4 right-4 z-30 flex items-center justify-between gap-2.5 pointer-events-none animate-float-down">        <div className="flex items-center gap-2.5 pointer-events-auto flex-1 min-w-0 md:flex-initial">
          <SearchBar
            value={search}
            onChange={setSearch}
            onSelectLocation={(loc: LocationSearchResult) => {
              setFlyToTarget({
                lat: loc.lat,
                lng: loc.lng,
                name: loc.name,
                timestamp: Date.now(),
              });
            }}
            animalItems={dynamicFilterChips}
            activeAnimal={activeAnimal}
            onSelectAnimal={setActiveAnimal}
            onFilterClick={() => setIsFilterDrawerOpen((prev) => !prev)}
            userCenter={mapCenter ?? userLocation}
          />
          <div className="hidden md:block">
            <AnimalFilterChips
              items={dynamicFilterChips}
              activeItem={activeAnimal}
              onSelect={setActiveAnimal}
            />
          </div>
        </div>

        <div className="pointer-events-auto shrink-0 hidden md:block">
          <FilterDropdown
            onClick={() => setIsFilterDrawerOpen((prev) => !prev)}
            selectedCount={selectedCategories.length}
          />
        </div>
      </div>

      <MapHintBanner />

      {/* 1.1 Animal Filter Drawer / Modal */}
      <AnimalFilterDrawer
        isOpen={isFilterDrawerOpen}
        onClose={() => setIsFilterDrawerOpen(false)}
        selectedCategories={selectedCategories}
        onChange={setSelectedCategories}
        options={backendAnimals}
      />

      {/* 2. Desktop Split View */}
        {showSpotCard && selectedSpot && (
          <div className="absolute top-20 left-4 right-4 bottom-6 z-20 hidden md:flex items-start gap-3 pointer-events-none">
            <div
              key={selectedSpot.id}
              className="pointer-events-auto shrink-0 animate-card-pop"
            >
            <SpotCard
              data={selectedSpot}
              animalPinMap={animalPinMap}
              onClose={() => {
                setShowSpotCard(false);
                setPhotoViewerOpen(false);
              }}
              onPhotoClick={handleOpenPhotoViewer}
              activePhotoIndex={photoViewerOpen ? initialPhotoIndex : undefined}
            />
          </div>

          {photoViewerOpen && (
            <div className="pointer-events-auto shrink-0">
              <SpotPhotoViewerModal
                isOpen={photoViewerOpen}
                onClose={() => setPhotoViewerOpen(false)}
                images={activePhotoList}
                initialIndex={initialPhotoIndex}
                onIndexChange={setInitialPhotoIndex}
              />
            </div>
          )}
        </div>
      )}

      {/* 3. Mobile Bottom Drawer / Sheet */}
      <MobileSpotDrawer
        spot={selectedSpot}
        category={selectedCategory}
        animalPinMap={animalPinMap}
        isOpen={showSpotCard}
        onClose={() => setShowSpotCard(false)}
        onPhotoClick={handleOpenPhotoViewer}
      />

      {/* 4. Full-Screen Photo Viewer Modal (Mobile only) */}
      <SpotPhotoViewerModal
        isOpen={photoViewerOpen}
        onClose={() => setPhotoViewerOpen(false)}
        images={activePhotoList}
        initialIndex={initialPhotoIndex}
      />

      {/* 5. Interactive Leaflet Map */}
      <div className="flex-1 w-full relative h-full">
        <div className="absolute bottom-24 right-4 z-20 pointer-events-auto">
          <MapFloatingControls
            onLocateMe={handleLocateMe}
            isLocating={isLocating}
            onZoomIn={() =>
              setZoomTrigger({ type: "in", timestamp: Date.now() })
            }
            onZoomOut={() =>
              setZoomTrigger({ type: "out", timestamp: Date.now() })
            }
          />
        </div>
        <MapComponent
          spots={filteredSpots}
          selectedSpotId={selectedSpot?.id || null}
          animalPinMap={animalPinMap}
          zoomTrigger={zoomTrigger}
          flyToTarget={flyToTarget}
          userLocation={userLocation}
          onMapCenterChange={setMapCenter}
          onRightClick={handleMapDoubleClick}
          onSelectSpot={handleSelectSpot}
          onSelectCategory={handleSelectCategory}
        />
      </div>

      {/* 6. Modal for adding new spots */}
      <SpotModal
        isOpen={isOpen}
        onClose={setIsOpen}
        spotData={addSpotCoord}
        onSaveSpot={handleAddNewSpot}
      />
    </main>
  );
}
