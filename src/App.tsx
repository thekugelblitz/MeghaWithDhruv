import React, { useState, useEffect, useRef } from 'react';
import {
  Camera,
  Image as ImageIcon,
  User,
  Menu,
  X,
  ChevronDown,
  QrCode,
  Copy,
  Sparkles,
  Smartphone,
  ExternalLink,
  Check,
  Plus,
  MessageCircle,
  MapPin
} from 'lucide-react';
import { motion, AnimatePresence, useMotionValue, useSpring, useTransform, useScroll } from 'framer-motion';
import { initializeApp, type FirebaseApp, type FirebaseOptions } from 'firebase/app';
import { getAuth, signInAnonymously, signInWithCustomToken, onAuthStateChanged, type Auth } from 'firebase/auth';
import { getFirestore, collection, addDoc, onSnapshot, type Firestore } from 'firebase/firestore';

interface PhotoItem {
  id: string;
  userId: string;
  imageData: string;
  createdAt: number;
  caption?: string;
}

interface MemoryItem {
  id: string;
  image: string;
  fallbackImage: string;
  caption: string;
  dateOrPlace: string;
}

interface AppUser {
  uid: string;
}

interface TiltWrapperProps {
  children: React.ReactNode;
  className?: string;
}

// --- Configuration & Constants ---
// Automatic Guest POV Photo Reveal Date: February 13th, 2027 (Morning after the Feb 12th Wedding)
const WEDDING_DATE = new Date('2027-02-13T00:00:00');
// Wedding Ceremony Start Date & Time for RSVP Countdown: February 12th, 2027 at 4:00 PM
const WEDDING_CEREMONY_DATE = new Date('2027-02-12T16:00:00');
const MAX_PHOTOS_PER_USER = 25;

// Safe Firebase Initialization with graceful fallback for static/preview mode
let app: FirebaseApp | null = null;
let auth: Auth | null = null;
let db: Firestore | null = null;

const appId =
  typeof __app_id !== 'undefined'
    ? __app_id
    : import.meta.env.VITE_APP_ID || 'megha-dhruv-wedding';

function resolveFirebaseConfig(): FirebaseOptions | null {
  if (typeof __firebase_config !== 'undefined' && __firebase_config) {
    return JSON.parse(__firebase_config) as FirebaseOptions;
  }
  if (import.meta.env.VITE_FIREBASE_CONFIG) {
    return JSON.parse(import.meta.env.VITE_FIREBASE_CONFIG) as FirebaseOptions;
  }
  if (import.meta.env.VITE_FIREBASE_API_KEY && import.meta.env.VITE_FIREBASE_PROJECT_ID) {
    return {
      apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
      authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
      projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
      storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
      messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
      appId: import.meta.env.VITE_FIREBASE_APP_ID,
    };
  }
  return null;
}

try {
  const rawConfig = resolveFirebaseConfig();
  if (rawConfig && rawConfig.apiKey) {
    app = initializeApp(rawConfig);
    auth = getAuth(app);
    db = getFirestore(app);
  }
} catch (err) {
  console.warn('Firebase preview fallback active:', err);
}

// Initial sample Indian wedding POV snaps so the gallery feels alive in preview
const INITIAL_SAMPLE_PHOTOS: PhotoItem[] = [
  {
    id: 'sample-1',
    userId: 'guest-sample-1',
    imageData: 'https://images.unsplash.com/photo-1583939003579-730e3918a45a?auto=format&fit=crop&q=80&w=600',
    createdAt: Date.now() - 3600000 * 3,
    caption: 'Sangeet Night Glow'
  },
  {
    id: 'sample-2',
    userId: 'guest-sample-2',
    imageData: 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&q=80&w=600',
    createdAt: Date.now() - 3600000 * 2,
    caption: 'Bridal Details'
  },
  {
    id: 'sample-3',
    userId: 'guest-sample-3',
    imageData: 'https://images.unsplash.com/photo-1598560917505-59a3ad559071?auto=format&fit=crop&q=80&w=600',
    createdAt: Date.now() - 3600000,
    caption: 'Golden Kundan & Rings'
  }
];

// --- Memories Polaroid Slots (Mapped to your 10 uploaded couple photos + editable captions) ---
const INITIAL_MEMORIES_POLAROIDS: MemoryItem[] = [
  {
    id: 'mem-1',
    image: 'IMG_5315_2.jpg',
    fallbackImage: 'https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=900&q=85',
    caption: 'Toronto Harbourfront Sunset',
    dateOrPlace: 'Toronto • #01'
  },
  {
    id: 'mem-2',
    image: 'IMG_9741_2.jpg',
    fallbackImage: 'https://images.unsplash.com/photo-1511285560929-80b456fea0bc?auto=format&fit=crop&w=900&q=85',
    caption: 'Candlelight Concert Evening',
    dateOrPlace: 'Date Night • #02'
  },
  {
    id: 'mem-3',
    image: 'IMG_5322_2.jpg',
    fallbackImage: 'https://images.unsplash.com/photo-1583939003579-730e3918a45a?auto=format&fit=crop&w=900&q=85',
    caption: 'Festive Garba & Navratri Nights',
    dateOrPlace: 'Celebrations • #03'
  },
  {
    id: 'mem-4',
    image: 'IMG_7280_2.jpg',
    fallbackImage: 'https://images.unsplash.com/photo-1522673607200-164d1b6ce486?auto=format&fit=crop&w=900&q=85',
    caption: 'Golden Hour Archway Stroll',
    dateOrPlace: 'Guild Park • #04'
  },
  {
    id: 'mem-5',
    image: 'IMG_2101_2.jpg',
    fallbackImage: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=900&q=85',
    caption: 'First Trip Together to Vancouver',
    dateOrPlace: 'Whistler / BC • #05'
  },
  {
    id: 'mem-6',
    image: 'IMG_7938_2.jpg',
    fallbackImage: 'https://images.unsplash.com/photo-1529634806980-85c3dd6d34ac?auto=format&fit=crop&w=900&q=85',
    caption: 'Overlooking the Lake & Pines',
    dateOrPlace: 'Weekend Escape • #06'
  },
  {
    id: 'mem-7',
    image: 'IMG_7964_2.jpg',
    fallbackImage: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=900&q=85',
    caption: 'Running Along the Shoreline',
    dateOrPlace: 'Summer • #07'
  },
  {
    id: 'mem-8',
    image: 'IMG_8026_2.jpg',
    fallbackImage: 'https://images.unsplash.com/photo-1520854221256-17451cc331bf?auto=format&fit=crop&w=900&q=85',
    caption: 'Walking Side by Side',
    dateOrPlace: 'Engagement • #08'
  },
  {
    id: 'mem-9',
    image: 'IMG_8016_2.jpg',
    fallbackImage: 'https://images.unsplash.com/photo-1515934751635-c81c6bc9a2d8?auto=format&fit=crop&w=900&q=85',
    caption: 'The Ring & Forever Promise',
    dateOrPlace: 'She Said Yes • #09'
  },
  {
    id: 'mem-10',
    image: 'IMG_8012_2.jpg',
    fallbackImage: 'https://images.unsplash.com/photo-1537633552985-df8429e8048b?auto=format&fit=crop&w=900&q=85',
    caption: 'Stone Steps & White Roses',
    dateOrPlace: 'Chapter Forever • #10'
  }
];

// --- 3D & Animation Components ---
const FloatingParticles = () => {
  const [particles] = useState(() =>
    Array.from({ length: 20 }, () => ({
      initX: Math.random() * (typeof window !== 'undefined' ? window.innerWidth : 1000),
      initY: Math.random() * (typeof window !== 'undefined' ? window.innerHeight : 1000),
      targetY: Math.random() * -300 - 100,
      targetX: Math.random() * 200 - 100,
      peakOpacity: Math.random() * 0.5 + 0.1,
      duration: 15 + Math.random() * 20,
      delay: Math.random() * 10
    }))
  );

  return (
    <div className="fixed inset-0 pointer-events-none overflow-hidden z-0">
      {particles.map((p, i) => (
        <motion.div
          key={i}
          className="absolute w-1 h-1 bg-[#c9a661]/60 rounded-full blur-[1px]"
          initial={{ x: p.initX, y: p.initY }}
          animate={{
            y: [null, p.targetY],
            x: [null, p.targetX],
            opacity: [0, p.peakOpacity, 0],
          }}
          transition={{
            duration: p.duration,
            repeat: Infinity,
            ease: 'linear',
            delay: p.delay
          }}
        />
      ))}
    </div>
  );
};

const TiltWrapper = ({ children, className }: TiltWrapperProps) => {
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const mouseXSpring = useSpring(x, { stiffness: 150, damping: 15 });
  const mouseYSpring = useSpring(y, { stiffness: 150, damping: 15 });
  const rotateX = useTransform(mouseYSpring, [-0.5, 0.5], ['8deg', '-8deg']);
  const rotateY = useTransform(mouseXSpring, [-0.5, 0.5], ['-8deg', '8deg']);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const width = rect.width;
    const height = rect.height;
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;
    x.set(mouseX / width - 0.5);
    y.set(mouseY / height - 0.5);
  };

  return (
    <motion.div
      onMouseMove={handleMouseMove}
      onMouseLeave={() => { x.set(0); y.set(0); }}
      style={{ rotateX, rotateY, transformStyle: 'preserve-3d' }}
      className={className}
    >
      <div style={{ transform: 'translateZ(30px)' }}>
        {children}
      </div>
    </motion.div>
  );
};

// Exact Ornamental Lord Ganesha & Overlapping Gold Cursive MD Monogram matching "Megha & Dhruv"
const InvitationGaneshMonogram = () => (
  <div className="relative inline-flex items-center justify-center select-none mx-auto">
    <svg
      viewBox="0 0 420 420"
      className="w-40 h-40 sm:w-48 sm:h-48 md:w-52 md:h-52 overflow-visible drop-shadow-[0_6px_16px_rgba(176,58,91,0.16)]"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="Lord Ganesha Emblem with MD Monogram"
    >
      <defs>
        <linearGradient id="ganeshRose" x1="60" y1="20" x2="340" y2="390" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#b03a5b" />
          <stop offset="50%" stopColor="#b03a5b" />
          <stop offset="100%" stopColor="#b03a5b" />
        </linearGradient>
        <linearGradient id="monogramGold" x1="295" y1="145" x2="395" y2="235" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#c29538" />
          <stop offset="50%" stopColor="#9e7320" />
          <stop offset="100%" stopColor="#7a5410" />
        </linearGradient>
      </defs>

      {/* --- Multi-Tiered Ornamental Mukut (Crown) --- */}
      <g fill="url(#ganeshRose)">
        {/* Top Kalash / Finial */}
        <path d="M210 18 C215 26, 221 33, 221 38 C221 43, 216 46, 210 46 C204 46, 199 43, 199 38 C199 33, 205 26, 210 18 Z" />
        {/* Tier 1 */}
        <path d="M210 48 C222 48, 232 54, 232 61 C232 65, 227 67, 221 65 C217 63, 213 61, 210 61 C207 61, 203 63, 199 65 C193 67, 188 65, 188 61 C188 54, 198 48, 210 48 Z" />
        {/* Tier 2 */}
        <path d="M210 64 C228 64, 245 72, 246 82 C246 87, 239 89, 232 85 C225 81, 218 78, 210 78 C202 78, 195 81, 188 85 C181 89, 174 87, 174 82 C175 72, 192 64, 210 64 Z" />
        {/* Tier 3 with Central Lotus Flame */}
        <path d="M210 81 C216 89, 220 97, 220 105 C220 112, 215 117, 210 120 C205 117, 200 112, 200 105 C200 97, 204 89, 210 81 Z" />
        <path d="M196 87 C185 88, 175 94, 173 103 C172 108, 177 111, 183 108 C189 105, 194 98, 196 87 Z" />
        <path d="M224 87 C235 88, 245 94, 247 103 C248 108, 243 111, 237 108 C231 105, 226 98, 224 87 Z" />
        {/* Tier 4 Wide Floral Arches */}
        <path d="M168 95 C154 96, 144 105, 145 115 C146 121, 153 123, 160 119 C166 115, 170 106, 168 95 Z" />
        <path d="M252 95 C266 96, 276 105, 275 115 C274 121, 267 123, 260 119 C254 115, 250 106, 252 95 Z" />
        <path d="M192 104 C180 107, 171 114, 171 122 C171 127, 178 128, 185 124 C191 120, 194 112, 192 104 Z" />
        <path d="M228 104 C240 107, 249 114, 249 122 C249 127, 242 128, 235 124 C229 120, 226 112, 228 104 Z" />
        {/* Crown Base Band & Jeweled Dots */}
        <path d="M164 131 C182 122, 238 122, 256 131 L251 143 C234 134, 186 134, 169 143 Z" />
        <path d="M172 147 C190 138, 230 138, 248 147 L245 153 C228 145, 192 145, 175 153 Z" />
        <circle cx="164" cy="123" r="3.2" />
        <circle cx="198" cy="119" r="3.5" />
        <circle cx="210" cy="124" r="3.2" />
        <circle cx="222" cy="119" r="3.5" />
        <circle cx="256" cy="123" r="3.2" />
        {/* Delicate Left Crown Hairline */}
        <path d="M160 128 C146 126, 134 128, 126 131 C135 129, 148 129, 160 130 Z" />

        {/* --- Right Side Ear / Tilak Flourish --- */}
        <path d="M255 141 C264 133, 277 134, 281 141 C272 141, 264 147, 261 157 C264 164, 270 165, 274 160 C277 156, 283 157, 284 163 C285 170, 278 176, 270 175 C261 174, 254 166, 254 155 C254 149, 254 144, 255 141 Z" />

        {/* --- Forehead, Eyebrow & Serene Closed Eye --- */}
        <path d="M196 171 C209 162, 228 162, 240 175 C243 179, 246 185, 246 190 C242 182, 234 174, 223 172 C212 170, 202 173, 196 171 Z" />
        <path d="M204 185 C215 186, 228 190, 236 197 C238 202, 238 208, 237 212 C233 205, 225 198, 215 193 C209 190, 205 188, 204 185 Z" />

        {/* --- Large Sweeping Left Ear --- */}
        <path d="M169 143 C176 155, 178 176, 169 198 C173 175, 168 158, 156 151 C132 138, 94 156, 68 190 C92 199, 114 218, 126 244 C135 264, 146 277, 160 280 C172 282, 181 273, 185 256 C188 243, 189 231, 189 221 C193 237, 198 253, 210 262 C222 271, 236 273, 246 278 C240 285, 228 286, 218 282 C207 278, 198 279, 194 287 C190 295, 195 305, 204 307 C212 308, 218 302, 216 295 C214 291, 209 290, 206 293 C205 289, 211 286, 217 288 C225 291, 229 301, 224 310 C219 319, 206 322, 194 317 C181 312, 174 298, 176 286 C164 291, 151 290, 141 282 C136 292, 136 306, 143 317 C153 333, 174 342, 198 342 C236 342, 266 312, 272 266 C277 231, 268 192, 253 166 C271 189, 283 227, 281 268 C277 325, 239 362, 192 361 C154 360, 124 335, 118 301 C114 280, 120 261, 127 248 C113 224, 89 205, 62 195 C88 156, 130 135, 169 143 Z" />

        {/* --- Inner Ear Spiral & Droplets --- */}
        <path d="M161 174 C165 186, 163 203, 155 218 C156 202, 155 188, 147 179 C132 163, 102 167, 81 187 C102 174, 128 172, 142 186 C149 193, 152 205, 155 218 Z" />
        <path d="M107 245 C114 257, 111 273, 98 279 C85 285, 70 278, 66 264 C62 249, 71 232, 86 228 C96 225, 104 228, 107 234 C97 231, 84 235, 79 246 C74 257, 80 269, 90 270 C99 271, 105 263, 103 255 C101 249, 95 247, 91 250 C95 244, 103 242, 107 245 Z" />
        <path d="M84 222 C79 221, 74 223, 71 226 C73 221, 79 218, 84 222 Z" />
        <path d="M74 287 C77 294, 75 302, 69 306 C68 299, 70 292, 74 287 Z" />
        <path d="M85 296 C88 304, 85 314, 78 318 C77 310, 79 302, 85 296 Z" />
        <path d="M97 303 C100 311, 96 320, 89 324 C89 316, 91 309, 97 303 Z" />

        {/* --- Single Tusk & Gentle Smile --- */}
        <path d="M225 249 C221 257, 223 268, 231 273 C239 278, 249 277, 256 273 C248 273, 239 271, 234 265 C230 260, 229 254, 225 249 Z" />
        <path d="M229 251 C236 250, 245 256, 249 266 C243 263, 236 258, 229 251 Z" />

        {/* --- Sweeping Trunk & Lower Floral Scrollwork --- */}
        <path d="M104 266 C98 302, 112 344, 146 367 C183 392, 237 386, 268 354 C288 333, 307 325, 324 333 C341 341, 347 363, 336 378 C327 390, 310 392, 299 382 C290 374, 290 359, 299 351 C306 345, 317 346, 321 354 C324 360, 320 367, 314 368 C317 364, 316 359, 312 357 C307 355, 302 359, 303 365 C304 373, 314 378, 323 373 C333 367, 335 352, 325 344 C313 334, 294 341, 281 360 C257 396, 204 410, 155 391 C109 373, 88 320, 104 266 Z" />
        {/* Inner Trunk Feather Flourishes */}
        <path d="M126 324 C135 338, 151 347, 169 349 C155 353, 138 346, 126 324 Z" />
        <path d="M138 350 C156 366, 183 372, 209 367 C190 377, 161 376, 138 350 Z" />
        <path d="M161 374 C184 385, 212 383, 232 368 C218 386, 187 392, 161 374 Z" />
        <path d="M196 385 C215 384, 234 373, 245 356 C239 375, 219 388, 196 385 Z" />

        {/* --- Right Side Swirling Petals & Volutes --- */}
        <path d="M279 294 C293 283, 315 284, 329 297 C314 294, 297 297, 285 308 C279 304, 277 298, 279 294 Z" />
        <path d="M274 316 C293 302, 323 304, 341 322 C354 335, 359 354, 353 370 C349 380, 340 387, 331 389 C342 379, 347 362, 341 345 C334 326, 312 316, 291 322 C283 324, 277 321, 274 316 Z" />
        <path d="M289 275 C297 265, 312 263, 324 268 C312 270, 301 274, 293 281 C289 280, 288 277, 289 275 Z" />
        <path d="M293 257 C302 246, 319 243, 333 250 C319 252, 306 256, 297 264 C293 262, 292 259, 293 257 Z" />
        <path d="M336 271 C341 276, 343 284, 340 291 C338 284, 336 278, 336 271 Z" />
        <path d="M346 285 C351 291, 352 300, 348 307 C347 299, 346 292, 346 285 Z" />
        <path d="M242 343 C255 335, 272 337, 281 348 C270 345, 258 347, 249 354 C244 351, 241 347, 242 343 Z" />
        <path d="M259 362 C263 369, 262 379, 255 385 C255 377, 256 369, 259 362 Z" />
        <path d="M246 373 C249 380, 247 389, 240 394 C241 387, 242 379, 246 373 Z" />
      </g>

      {/* --- Overlapping Cursive Gold 'MD' Monogram on the Right Side --- */}
      <g
        stroke="url(#monogramGold)"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      >
        {/* Calligraphic 'M' */}
        <path
          d="M294 176 C303 162, 323 156, 335 162 C326 175, 313 193, 304 205 C318 189, 337 167, 351 157 C344 172, 334 190, 330 202 C342 187, 359 167, 374 155 C364 172, 353 192, 351 203 C350 208, 355 209, 362 204"
          strokeWidth="2.3"
        />
        {/* Flourish Loop on M */}
        <path
          d="M329 161 C316 157, 297 166, 293 178 C290 186, 297 190, 307 186 C319 182, 333 175, 345 174"
          strokeWidth="1.35"
        />
        {/* Interlocking Calligraphic 'D' */}
        <path
          d="M338 179 C329 194, 319 212, 311 224 C325 224, 345 219, 353 205 C360 193, 352 181, 336 181 C318 181, 302 194, 301 209 C300 223, 314 231, 330 227 C343 224, 353 214, 356 203"
          strokeWidth="2.2"
        />
        {/* Delicate D Crossbar & Tail Swash */}
        <path
          d="M300 225 C307 222, 316 222, 324 224"
          strokeWidth="1.3"
        />
      </g>
    </svg>
  </div>
);

const compressImage = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file'));
    reader.onload = (event) => {
      const result = event.target?.result;
      if (typeof result !== 'string') {
        reject(new Error('Unexpected image read result'));
        return;
      }
      const img = new window.Image();
      img.onerror = () => reject(new Error('Failed to decode image'));
      img.src = result;
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const MAX_WIDTH = 600;
        const MAX_HEIGHT = 600;
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > MAX_WIDTH) {
            height *= MAX_WIDTH / width;
            width = MAX_WIDTH;
          }
        } else {
          if (height > MAX_HEIGHT) {
            width *= MAX_HEIGHT / height;
            height = MAX_HEIGHT;
          }
        }
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(result);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.6));
      };
    };
    reader.readAsDataURL(file);
  });
};

export default function App() {
  const [user, setUser] = useState<AppUser | null>(null);
  const [photos, setPhotos] = useState<PhotoItem[]>(INITIAL_SAMPLE_PHOTOS);
  const [memories, setMemories] = useState<MemoryItem[]>(INITIAL_MEMORIES_POLAROIDS);
  const [toastMessage, setToastMessage] = useState('');
  const [demoReveal, setDemoReveal] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  // QR Code & Deep-Link States
  const [isQrModalOpen, setIsQrModalOpen] = useState(false);
  const [qrLandingBanner, setQrLandingBanner] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [cameraPulse, setCameraPulse] = useState(false);

  // RSVP Form State
  const [rsvpForm, setRsvpForm] = useState({ name: '', whatsapp: '', sangeetGuests: '', weddingGuests: '' });
  const [isUploading, setIsUploading] = useState(false);

  // Live Wedding Countdown State
  const [countdown, setCountdown] = useState({ days: 0, hours: 0, minutes: 0, seconds: 0 });

  const fileInputRef = useRef<HTMLInputElement>(null);
  const memoryUploadInputRef = useRef<HTMLInputElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: scrollContainerRef });

  // Construct the direct QR URL that jumps straight to the POV Camera section
  const povDeepLinkUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}?section=pov#pov`
      : 'https://meghawedsdhruv.com/?section=pov#pov';

  const qrCodeImageUrl = `https://api.qrserver.com/v1/create-qr-code/?size=320x320&margin=12&color=1c1917&bgcolor=f5f5f4&data=${encodeURIComponent(povDeepLinkUrl)}`;

  // --- Scroll Progress Mappings (Total: 750vh) ---

  // 0.0 - 0.16: Scene 1 (Hero)
  const heroOpacity = useTransform(scrollYProgress, [0, 0.13, 0.16], [1, 1, 0]);
  const heroScale = useTransform(scrollYProgress, [0, 0.16], [1, 0.9]);
  const heroY = useTransform(scrollYProgress, [0, 0.16], ['0%', '-10%']);
  const heroPointerEvents = useTransform(scrollYProgress, (pos) => (pos < 0.15 ? 'auto' : 'none'));

  // 0.16 - 0.42: Scene 2 (Memories Polaroid Strip)
  const memoriesOpacity = useTransform(scrollYProgress, [0.16, 0.19, 0.39, 0.42], [0, 1, 1, 0]);
  const memoriesScale = useTransform(scrollYProgress, [0.16, 0.19, 0.39, 0.42], [0.95, 1, 1, 0.95]);
  const memoriesY = useTransform(scrollYProgress, [0.16, 0.19, 0.39, 0.42], ['4%', '0%', '0%', '-4%']);
  const memoriesStripX = useTransform(scrollYProgress, [0.19, 0.39], ['4%', '-68%']);
  const memoriesPointerEvents = useTransform(scrollYProgress, (pos) => (pos > 0.17 && pos < 0.41 ? 'auto' : 'none'));

  // 0.42 - 0.60: Scene 3 (Events & Blessings)
  const eventsOpacity = useTransform(scrollYProgress, [0.42, 0.45, 0.57, 0.60], [0, 1, 1, 0]);
  const eventsScale = useTransform(scrollYProgress, [0.42, 0.45, 0.57, 0.60], [0.95, 1, 1, 0.95]);
  const eventsY = useTransform(scrollYProgress, [0.42, 0.45, 0.57, 0.60], ['5%', '0%', '0%', '-5%']);
  const eventsPointerEvents = useTransform(scrollYProgress, (pos) => (pos > 0.43 && pos < 0.59 ? 'auto' : 'none'));

  // 0.60 - 0.80: Scene 4 (POV Camera & Gallery)
  const galleryOpacity = useTransform(scrollYProgress, [0.60, 0.63, 0.77, 0.80], [0, 1, 1, 0]);
  const galleryScale = useTransform(scrollYProgress, [0.60, 0.63, 0.77, 0.80], [0.95, 1, 1, 0.95]);
  const galleryY = useTransform(scrollYProgress, [0.60, 0.63, 0.77, 0.80], ['5%', '0%', '0%', '-5%']);
  const galleryPhotosX = useTransform(scrollYProgress, [0.65, 0.75], ['0%', '-65%']);
  const galleryPointerEvents = useTransform(scrollYProgress, (pos) => (pos > 0.61 && pos < 0.79 ? 'auto' : 'none'));

  // 0.80 - 1.0: Scene 5 (RSVP)
  const rsvpOpacity = useTransform(scrollYProgress, [0.80, 0.83, 1], [0, 1, 1]);
  const rsvpScale = useTransform(scrollYProgress, [0.80, 0.83, 1], [0.95, 1, 1]);
  const rsvpY = useTransform(scrollYProgress, [0.80, 0.83, 1], ['5%', '0%', '0%']);
  const rsvpPointerEvents = useTransform(scrollYProgress, (pos) => (pos > 0.81 ? 'auto' : 'none'));

  // --- Auth & Initial QR Deep-Link Detection ---
  useEffect(() => {
    if (!auth) {
      setUser({ uid: 'preview-guest-user' });
      return;
    }

    const initAuth = async () => {
      try {
        if (typeof __initial_auth_token !== 'undefined' && __initial_auth_token) {
          await signInWithCustomToken(auth!, __initial_auth_token);
        } else {
          await signInAnonymously(auth!);
        }
      } catch (err) {
        console.error('Auth error:', err);
        setUser({ uid: 'preview-guest-user' });
      }
    };
    initAuth();

    const unsubscribe = onAuthStateChanged(auth, (u) => {
      if (u) setUser(u);
    });
    return () => unsubscribe();
  }, []);

  // Check if guest arrived via QR Code (?section=pov or #pov)
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const isPovLink = params.get('section') === 'pov' || window.location.hash === '#pov';
      if (isPovLink) {
        setTimeout(() => {
          scrollToSection(0.68);
          setQrLandingBanner(true);
          setCameraPulse(true);
          showToast("Welcome to Megha & Dhruv's POV Camera! Tap the lens to snap a photo.");
        }, 400);
      }
    }
  }, []);

  // --- Live Countdown Timer to February 12th, 2027 ---
  useEffect(() => {
    const updateCountdown = () => {
      const now = new Date().getTime();
      const distance = Math.max(0, WEDDING_CEREMONY_DATE.getTime() - now);
      setCountdown({
        days: Math.floor(distance / (1000 * 60 * 60 * 24)),
        hours: Math.floor((distance / (1000 * 60 * 60)) % 24),
        minutes: Math.floor((distance / 1000 / 60) % 60),
        seconds: Math.floor((distance / 1000) % 60),
      });
    };
    updateCountdown();
    const timer = setInterval(updateCountdown, 1000);
    return () => clearInterval(timer);
  }, []);

  // --- Firestore Realtime Listener ---
  useEffect(() => {
    if (!user || !db) return;
    const photosRef = collection(db, 'artifacts', appId, 'public', 'data', 'pov_photos');
    const unsubPhotos = onSnapshot(
      photosRef,
      (snapshot) => {
        const photoData: PhotoItem[] = [];
        snapshot.forEach((doc) => {
          const data = doc.data() as Omit<PhotoItem, 'id'>;
          photoData.push({ id: doc.id, ...data });
        });
        photoData.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
        if (photoData.length > 0) {
          setPhotos(photoData);
        }
      },
      (error) => console.error('Error fetching photos:', error)
    );

    return () => unsubPhotos();
  }, [user]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(''), 3500);
  };

  const scrollToSection = (percentage: number) => {
    setIsMobileMenuOpen(false);
    if (typeof window !== 'undefined') {
      window.scrollTo({
        top: document.body.scrollHeight * percentage,
        behavior: 'smooth'
      });
    }
  };

  const handleSimulateQrScan = () => {
    setIsQrModalOpen(false);
    scrollToSection(0.68);
    setQrLandingBanner(true);
    setCameraPulse(true);
    showToast('QR Scan Simulated! Landed directly on Guest POV Camera.');
  };

  const handleCopyLink = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(povDeepLinkUrl);
      setCopiedLink(true);
      showToast('Direct POV Camera link copied to clipboard!');
      setTimeout(() => setCopiedLink(false), 2500);
    }
  };

  const handleMemoryCaptionChange = (id: string, newCaption: string) => {
    setMemories((prev) => prev.map((item) => (item.id === id ? { ...item, caption: newCaption } : item)));
  };

  const handleAddMemoryPhotos = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    const newItems = await Promise.all(
      files.map(async (file, i) => {
        const compressed = await compressImage(file);
        const num = memories.length + i + 1;
        return {
          id: `mem-custom-${Date.now()}-${i}`,
          image: compressed,
          fallbackImage: compressed,
          caption: file.name.replace(/\.[^/.]+$/, '').replace(/[_-]/g, ' '),
          dateOrPlace: `Memory • #${String(num).padStart(2, '0')}`
        };
      })
    );
    setMemories((prev) => [...prev, ...newItems]);
    showToast(`Added ${newItems.length} photo${newItems.length > 1 ? 's' : ''} to Memories!`);
    if (memoryUploadInputRef.current) memoryUploadInputRef.current.value = '';
  };

  const handleRsvpSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (db && user && user.uid !== 'preview-guest-user') {
      try {
        const rsvpRef = collection(db, 'artifacts', appId, 'public', 'data', 'rsvps');
        await addDoc(rsvpRef, {
          name: rsvpForm.name,
          whatsapp: rsvpForm.whatsapp,
          sangeetGuests: Number(rsvpForm.sangeetGuests || 0),
          weddingGuests: Number(rsvpForm.weddingGuests || 0),
          submittedAt: Date.now()
        });
      } catch (err) {
        console.error('Error saving RSVP:', err);
      }
    }

    const subject = encodeURIComponent(`Wedding RSVP - ${rsvpForm.name}`);
    const body = encodeURIComponent(
      `Namaste! Here is my RSVP for Megha & Dhruv's Wedding:\n\n` +
      `• Full Name: ${rsvpForm.name}\n` +
      `• Guests Attending Sangheet: ${rsvpForm.sangeetGuests}\n` +
      `• Guests Attending Wedding: ${rsvpForm.weddingGuests}\n` +
      `• WhatsApp Phone Number (for RSVP Confirmation): ${rsvpForm.whatsapp}\n\n` +
      `Please send my RSVP confirmation via WhatsApp to ${rsvpForm.whatsapp}.`
    );

    window.location.href = `mailto:meghawithdhruv@gmail.com?subject=${subject}&body=${body}`;
    showToast(`RSVP sent to meghawithdhruv@gmail.com! WhatsApp confirmation will go to ${rsvpForm.whatsapp}.`);
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const currentUid = user?.uid || 'preview-guest-user';
    const myPhotosCount = photos.filter((p) => p.userId === currentUid).length;
    if (myPhotosCount >= MAX_PHOTOS_PER_USER) {
      showToast("You've reached the maximum of 25 photos!");
      return;
    }

    setIsUploading(true);
    setCameraPulse(false);
    try {
      const compressedBase64 = await compressImage(file);
      const newPhotoObj: PhotoItem = {
        id: `local-${Date.now()}`,
        userId: currentUid,
        imageData: compressedBase64,
        createdAt: Date.now()
      };

      if (db && user && user.uid !== 'preview-guest-user') {
        const photosRef = collection(db, 'artifacts', appId, 'public', 'data', 'pov_photos');
        await addDoc(photosRef, {
          userId: user.uid,
          imageData: compressedBase64,
          createdAt: Date.now()
        });
      } else {
        setPhotos((prev) => [newPhotoObj, ...prev]);
      }
      showToast('Photo snapped! Developing on Feb 13th, 2027.');
    } catch (err) {
      console.error(err);
      showToast('Failed to save photo.');
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const currentUid = user?.uid || 'preview-guest-user';
  const myPhotosCount = photos.filter((p) => p.userId === currentUid).length;
  const photosRemaining = Math.max(0, MAX_PHOTOS_PER_USER - myPhotosCount);
  const isRevealed = new Date() >= WEDDING_DATE || demoReveal;

  return (
    <div ref={scrollContainerRef} className="relative bg-[#f7efe2] text-[#7a2640] font-sans selection:bg-[#e6b8c6] selection:text-[#4a1428]" style={{ height: '750vh' }}>
      {/* Subtle Floating Golden Dust Particles */}
      <FloatingParticles />

      {/* Toast Notification */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div
            initial={{ opacity: 0, y: -50 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -50 }}
            className="fixed top-20 left-1/2 -translate-x-1/2 z-[110] bg-[#fbf4e8] text-[#7a2640] px-6 py-3 rounded-full shadow-2xl font-medium text-sm border border-[#f0e2cf] text-center max-w-[90vw] sm:min-w-max"
          >
            {toastMessage}
          </motion.div>
        )}
      </AnimatePresence>

      {/* QR Code Venue Table Card & Direct Access Modal */}
      <AnimatePresence>
        {isQrModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] bg-[#4a1428]/70 backdrop-blur-md flex items-center justify-center p-4"
            onClick={() => setIsQrModalOpen(false)}
          >
            <motion.div
              initial={{ scale: 0.9, y: 20, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              exit={{ scale: 0.9, y: 20, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-[#fbf4e8] text-[#7a2640] w-full max-w-md rounded-sm p-6 sm:p-8 shadow-2xl border border-[#e0c9a6] relative overflow-hidden"
            >
              <button
                onClick={() => setIsQrModalOpen(false)}
                className="absolute top-4 right-4 p-2 text-[#a9781f] hover:text-[#7a2640] transition-colors"
                aria-label="Close QR Modal"
              >
                <X size={20} />
              </button>

              <div className="text-center space-y-3">
                <p className="text-[11px] uppercase tracking-[0.25em] text-[#a9781f] font-semibold">
                  || Om Shree Ganeshay Namah ||
                </p>
                <h3 className="font-serif text-3xl text-[#7a2640]">Guest POV Camera</h3>
                <p className="text-xs text-[#8a5a3a] font-light max-w-xs mx-auto leading-relaxed">
                  Scan this QR code at the venue in Gandhinagar & Khoraj to open the disposable camera directly and upload your snaps.
                </p>

                {/* QR Code Frame */}
                <div className="my-6 inline-block p-4 bg-white rounded-xl shadow-inner border border-[#f0e2cf]">
                  <img
                    src={qrCodeImageUrl}
                    alt="Guest POV Camera QR Code"
                    className="w-48 h-48 sm:w-56 sm:h-56 object-contain mx-auto"
                  />
                  <div className="mt-3 pt-2 border-t border-[#fbf4e8] flex items-center justify-center gap-1.5 text-[11px] font-serif italic text-[#8a5a3a]">
                    <Sparkles size={12} className="text-amber-700" />
                    <span>Auto-Reveals February 13th, 2027</span>
                  </div>
                </div>

                <p className="font-serif italic text-lg text-[#8f3150]">Megha & Dhruv</p>

                {/* Action Buttons */}
                <div className="pt-4 space-y-2.5">
                  <button
                    onClick={handleSimulateQrScan}
                    className="w-full py-3 px-4 bg-[#7a2640] text-[#fbf4e8] rounded hover:bg-[#8f3150] transition-all text-xs uppercase tracking-widest font-semibold flex items-center justify-center gap-2 shadow-lg"
                  >
                    <Smartphone size={15} />
                    Simulate QR Scan (Jump to Camera)
                  </button>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      onClick={handleCopyLink}
                      className="py-2.5 px-3 bg-[#f0e2cf]/80 hover:bg-[#e0c9a6]/80 text-[#8f3150] rounded transition-colors text-xs font-medium flex items-center justify-center gap-1.5"
                    >
                      {copiedLink ? <Check size={14} className="text-emerald-700" /> : <Copy size={14} />}
                      {copiedLink ? 'Link Copied' : 'Copy QR Link'}
                    </button>
                    <button
                      onClick={() => window.print()}
                      className="py-2.5 px-3 bg-[#f0e2cf]/80 hover:bg-[#e0c9a6]/80 text-[#8f3150] rounded transition-colors text-xs font-medium flex items-center justify-center gap-1.5"
                    >
                      <ExternalLink size={14} />
                      Print Table Card
                    </button>
                  </div>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Top Navigation Bar */}
      <nav className="fixed top-0 left-0 right-0 z-50 px-6 py-4 flex justify-between items-center bg-[#fbf3e6]/75 backdrop-blur-md border-t-4 border-black border-b border-[#c9a661]/50">
        <div className="flex items-center gap-3 cursor-pointer group" onClick={() => scrollToSection(0)}>
          <div className="w-11 h-11 rounded-full bg-[#fbf4e8] border border-[#c9a661]/70 flex items-center justify-center shadow-sm group-hover:scale-105 transition-transform">
            <svg
              viewBox="286 150 96 84"
              className="w-8 h-8 overflow-visible"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              role="img"
              aria-label="MD Monogram"
            >
              <defs>
                <linearGradient id="navMonogramGold" x1="290" y1="152" x2="378" y2="230" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#c29538" />
                  <stop offset="50%" stopColor="#9e7320" />
                  <stop offset="100%" stopColor="#7a5410" />
                </linearGradient>
              </defs>
              <g
                stroke="url(#navMonogramGold)"
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
              >
                {/* Calligraphic 'M' matching the Ganesha emblem */}
                <path
                  d="M294 176 C303 162, 323 156, 335 162 C326 175, 313 193, 304 205 C318 189, 337 167, 351 157 C344 172, 334 190, 330 202 C342 187, 359 167, 374 155 C364 172, 353 192, 351 203 C350 208, 355 209, 362 204"
                  strokeWidth="2.9"
                />
                {/* Flourish Loop on M */}
                <path
                  d="M329 161 C316 157, 297 166, 293 178 C290 186, 297 190, 307 186 C319 182, 333 175, 345 174"
                  strokeWidth="1.75"
                />
                {/* Interlocking Calligraphic 'D' matching the Ganesha emblem */}
                <path
                  d="M338 179 C329 194, 319 212, 311 224 C325 224, 345 219, 353 205 C360 193, 352 181, 336 181 C318 181, 302 194, 301 209 C300 223, 314 231, 330 227 C343 224, 353 214, 356 203"
                  strokeWidth="2.8"
                />
                {/* Delicate D Crossbar & Tail Swash */}
                <path
                  d="M300 225 C307 222, 316 222, 324 224"
                  strokeWidth="1.7"
                />
              </g>
            </svg>
          </div>
          <span className="font-serif tracking-widest uppercase text-sm font-semibold opacity-90 hidden sm:block">Megha & Dhruv</span>
        </div>

        <div className="hidden md:flex items-center gap-8 text-sm font-medium tracking-wide">
          <button onClick={() => scrollToSection(0)} className="hover:text-[#9a6b14] transition-colors">Home</button>
          <button onClick={() => scrollToSection(0.24)} className="hover:text-[#9a6b14] transition-colors">Memories</button>
          <button onClick={() => scrollToSection(0.50)} className="hover:text-[#9a6b14] transition-colors">Events</button>
          <button onClick={() => scrollToSection(0.68)} className="hover:text-[#9a6b14] transition-colors flex items-center gap-1.5">
            <Camera size={14} />
            POV Gallery
          </button>
          <button
            onClick={() => setIsQrModalOpen(true)}
            className="text-[#b03a5b] hover:text-[#7a2640] transition-colors flex items-center gap-1.5 border border-[#a8486a] px-3 py-1.5 rounded-full text-xs uppercase tracking-wider"
          >
            <QrCode size={13} />
            POV QR
          </button>
          <button onClick={() => scrollToSection(0.9)} className="px-5 py-2 bg-[#b03a5b] text-white rounded hover:bg-[#9a2f4d] transition-colors">RSVP</button>
        </div>

        <div className="flex items-center gap-2 md:hidden">
          <button
            onClick={() => setIsQrModalOpen(true)}
            className="p-2 text-[#9a6b14] hover:text-[#7a2640] border border-[#8f3150] rounded-full"
            aria-label="Open QR Code"
          >
            <QrCode size={18} />
          </button>
          <button className="p-2 text-[#9a6b14]" onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)} aria-label="Toggle Menu">
            {isMobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
          </button>
        </div>
      </nav>

      {/* Mobile Drawer Menu */}
      <AnimatePresence>
        {isMobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }}
            className="fixed inset-0 z-40 bg-[#fbf3e6]/95 backdrop-blur-xl flex flex-col items-center justify-center gap-8 text-2xl font-serif pt-16"
          >
            <button onClick={() => scrollToSection(0)} className="hover:text-[#9a6b14] transition-colors">Opening</button>
            <button onClick={() => scrollToSection(0.24)} className="hover:text-[#9a6b14] transition-colors">Memories</button>
            <button onClick={() => scrollToSection(0.50)} className="hover:text-[#9a6b14] transition-colors">Events</button>
            <button onClick={() => scrollToSection(0.68)} className="hover:text-[#9a6b14] transition-colors">POV Gallery</button>
            <button
              onClick={() => { setIsMobileMenuOpen(false); setIsQrModalOpen(true); }}
              className="flex items-center gap-2 text-lg text-[#b03a5b] border border-[#a8486a] px-5 py-2 rounded-full"
            >
              <QrCode size={18} /> Venue QR Code
            </button>
            <button onClick={() => scrollToSection(0.9)} className="px-8 py-3 bg-[#b03a5b] text-white rounded-lg hover:bg-[#9a2f4d] transition-colors text-xl">RSVP Now</button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Sticky 750vh Viewport Container */}
      <div className="sticky top-0 h-screen w-full overflow-hidden flex items-center justify-center bg-[#f7efe2]">
        {/* Shared Full-Screen Indian Wedding Background matching Home Page visibility across all scenes */}
        <div className="absolute inset-0 z-0 pointer-events-none overflow-hidden inv-paper">
          {/* Tactile Cold-Press Cotton / Watercolor Paper Texture Overlay matching the Invitation Card */}
          <svg
            className="absolute inset-0 w-full h-full opacity-[0.42] mix-blend-multiply pointer-events-none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
          >
            <filter id="invitation-cotton-paper" x="0%" y="0%" width="100%" height="100%">
              <feTurbulence
                type="fractalNoise"
                baseFrequency="0.68"
                numOctaves="4"
                seed="14"
                stitchTiles="stitch"
                result="paperNoise"
              />
              <feDiffuseLighting
                in="paperNoise"
                lightingColor="#fffaf0"
                surfaceScale="1.65"
                result="embossedPaper"
              >
                <feDistantLight azimuth="45" elevation="62" />
              </feDiffuseLighting>
              <feColorMatrix
                type="matrix"
                values="0.96 0 0 0 0.02
                        0 0.94 0 0 0.015
                        0 0 0.90 0 0.01
                        0 0 0 1 0"
              />
            </filter>
            <rect width="100%" height="100%" filter="url(#invitation-cotton-paper)" />
          </svg>
          <div className="absolute inset-0 inv-glow" />
          <img
            src="/invitation/lanA.webp"
            alt=""
            onError={(e) => { e.currentTarget.style.display = 'none'; }}
            className="absolute top-0 left-[7%] md:left-[13%] h-[34vh] md:h-[46vh] w-auto opacity-95"
          />
          <img
            src="/invitation/lanB.webp"
            alt=""
            onError={(e) => { e.currentTarget.style.display = 'none'; }}
            className="absolute top-0 right-[7%] md:right-[13%] h-[46vh] md:h-[58vh] w-auto opacity-95"
          />
          <div className="absolute bottom-0 left-0 right-0 h-[13vh] md:h-[17vh] inv-band">
            <div className="absolute inset-0 inv-pattern" />
            <div className="absolute left-0 right-0 top-0 h-[3px] inv-gold" />
            <div className="absolute left-0 right-0 top-[7px] h-[1px] inv-gold" />
          </div>
          <img
            src="/invitation/clusL.webp"
            alt=""
            onError={(e) => { e.currentTarget.style.display = 'none'; }}
            className="absolute bottom-0 -left-[3vw] w-[34vw] md:w-[24vw] max-w-[380px] h-auto"
          />
          <img
            src="/invitation/clusR.webp"
            alt=""
            onError={(e) => { e.currentTarget.style.display = 'none'; }}
            className="absolute bottom-0 -right-[3vw] w-[38vw] md:w-[27vw] max-w-[440px] h-auto"
          />
        </div>

        {/* ================= SCENE 1: HERO ================= */}
        <motion.div
          style={{ opacity: heroOpacity, scale: heroScale, y: heroY, pointerEvents: heroPointerEvents }}
          className="absolute inset-0 w-full h-full flex flex-col items-center justify-center p-6 text-center z-10 bg-transparent"
        >
          {/* Faint Couple Portrait Background Layer on Home Page */}
          <div className="absolute inset-0 z-0 pointer-events-none overflow-hidden">
            <img
              src="IMG_8012.jpg"
              onError={(e) => {
                const img = e.currentTarget;
                if (!img.dataset.fallbackTried) {
                  img.dataset.fallbackTried = '1';
                  img.src = 'IMG_8012_2.jpg';
                } else {
                  img.style.display = 'none';
                }
              }}
              alt=""
              aria-hidden="true"
              className="w-full h-full object-cover object-center opacity-[0.17] mix-blend-multiply scale-105 filter sepia-[0.15] contrast-[0.95]"
            />
            <div
              className="absolute inset-0"
              style={{
                background:
                  'radial-gradient(circle at center, rgba(247, 239, 226, 0.52) 0%, rgba(247, 239, 226, 0.78) 58%, rgba(247, 239, 226, 0.94) 100%)',
              }}
            />
          </div>

          <div className="relative z-10 max-w-3xl mx-auto space-y-2 sm:space-y-2.5 px-4 pt-12 sm:pt-10">
            <motion.p
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.9 }}
              className="text-[11px] sm:text-xs uppercase tracking-[0.3em] text-[#9a6b14] font-semibold"
            >
              || Om Shree Ganeshaya Namah ||
            </motion.p>

            {/* Rose-Pink Ganesha Illustration & Overlapping Cursive Gold MD Monogram */}
            <motion.div
              initial={{ opacity: 0, scale: 0.92 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 1, delay: 0.08 }}
              className="flex items-center justify-center mb-6 md:mb-8"
            >
              <InvitationGaneshMonogram />
            </motion.div>

            <motion.p
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.95, delay: 0.14 }}
              className="font-serif italic text-lg md:text-xl text-[#8a5a3a] tracking-wide max-w-xl mx-auto"
            >
              Together with their families
            </motion.p>

            <motion.h1
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 1.1, delay: 0.2 }}
              className="text-5xl sm:text-7xl md:text-8xl text-[#b03a5b] leading-none pt-0.5 drop-shadow-sm"
            >
              Megha <span className="text-[#b03a5b] text-3xl sm:text-5xl md:text-6xl align-middle mx-1">&amp;</span> Dhruv
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 1, delay: 0.28 }}
              className="font-serif italic text-lg md:text-xl text-[#8a5a3a] tracking-wide max-w-xl mx-auto"
            >
              are requesting your gracious presence at their wedding on
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 1, delay: 0.36 }}
              className="space-y-1 pt-0.5"
            >
              <div className="h-[1px] w-28 bg-[#c9a661] mx-auto mb-2" />
              <p className="font-serif text-xl sm:text-2xl text-[#7a2640] font-semibold tracking-wide">
                Friday, February 12th, 2027
              </p>
              <p className="uppercase tracking-[0.25em] text-[11px] sm:text-xs text-[#9a6b14] font-semibold">
                Ahmedabad, Gujarat
              </p>
            </motion.div>

            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 1, delay: 0.52 }}
              className="pt-2 flex flex-col items-center gap-1 text-[#9a6b14]"
            >
              <button
                onClick={() => scrollToSection(0.24)}
                className="group flex flex-col items-center gap-1 text-[11px] uppercase tracking-[0.25em] font-semibold hover:text-[#7a2640] transition-colors"
              >
                <span>Scroll to Begin</span>
                <motion.div
                  animate={{ y: [0, 5, 0] }}
                  transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
                >
                  <ChevronDown size={18} />
                </motion.div>
              </button>
            </motion.div>
          </div>
        </motion.div>

        {/* ================= SCENE 2: MEMORIES POLAROID STRIP ================= */}
        <motion.div
          style={{ opacity: memoriesOpacity, scale: memoriesScale, y: memoriesY, pointerEvents: memoriesPointerEvents }}
          className="absolute inset-0 w-full h-full flex flex-col items-center justify-center z-15 bg-transparent"
        >
          {/* Section Header & Upload Button */}
          <div className="w-full max-w-6xl mx-auto px-6 md:px-12 pt-16 md:pt-20 pb-2 flex flex-wrap items-end justify-between gap-4 z-30">
            <div>
              <p className="text-[11px] uppercase tracking-[0.25em] text-[#9a6b14] font-semibold">
                Our Journey Together
              </p>
              <h2 className="text-4xl md:text-6xl font-serif text-[#b03a5b] leading-tight">
                Cherished Memories
              </h2>
            </div>

            <div className="flex items-center gap-3">
              <button
                onClick={() => memoryUploadInputRef.current?.click()}
                className="px-4 py-2 bg-[#fbf4e8]/90 hover:bg-[#fbf4e8] text-[#7a2640] border border-[#c9a661] rounded-full text-xs uppercase tracking-widest font-semibold flex items-center gap-1.5 shadow-sm transition-all"
              >
                <Plus size={14} />
                Add Memory Photo
              </button>
              <input
                type="file"
                accept="image/*"
                multiple
                ref={memoryUploadInputRef}
                onChange={handleAddMemoryPhotos}
                className="hidden"
              />
            </div>
          </div>

          {/* Horizontal Polaroid Strip */}
          <div className="relative z-20 w-full h-[64vh] flex items-center overflow-hidden">
            <motion.div
              style={{ x: memoriesStripX }}
              className="flex items-center gap-8 md:gap-10 px-8 md:px-16"
            >
              {memories.map((item, idx) => (
                <TiltWrapper key={item.id} className="flex-shrink-0">
                  <div
                    className={`w-64 sm:w-72 md:w-80 bg-[#fbf4e8] p-3.5 pb-5 shadow-[0_25px_60px_rgba(0,0,0,0.65)] border border-[#f0e2cf]/90 transition-transform duration-500 hover:scale-[1.03] ${
                      idx % 2 === 0 ? 'rotate-2 -translate-y-2' : '-rotate-2 translate-y-2'
                    }`}
                  >
                    {/* Polaroid Photo Window */}
                    <div className="relative w-full aspect-[4/5] bg-[#7a2640] overflow-hidden">
                      <img
                        src={item.image}
                        onError={(e) => {
                          if (item.fallbackImage && e.currentTarget.src !== item.fallbackImage) {
                            e.currentTarget.src = item.fallbackImage;
                          }
                        }}
                        alt={item.caption || `Memory ${idx + 1}`}
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute top-2.5 right-2.5 bg-[#4a1428]/60 backdrop-blur-sm text-[#f0e2cf] text-[10px] uppercase tracking-widest px-2 py-0.5 rounded-sm font-mono">
                        #{String(idx + 1).padStart(2, '0')}
                      </div>
                    </div>

                    {/* Polaroid Bottom Margin & Editable Caption Space */}
                    <div className="pt-3.5 px-1 space-y-1.5 text-[#8f3150]">
                      <input
                        type="text"
                        value={item.caption}
                        onChange={(e) => handleMemoryCaptionChange(item.id, e.target.value)}
                        aria-label={`Caption for memory ${idx + 1}`}
                        placeholder="Write a memory caption..."
                        className="w-full bg-transparent border-b border-dashed border-[#e0c9a6] focus:border-[#a8486a] focus:outline-none font-serif italic text-base md:text-lg text-[#7a2640] placeholder:text-[#c9a661] pb-0.5 transition-colors"
                      />
                      <div className="flex items-center justify-between text-[10px] uppercase tracking-[0.2em] text-[#9a6b14] font-medium pt-0.5">
                        <span>{item.dateOrPlace}</span>
                        <span>Megha & Dhruv</span>
                      </div>
                    </div>
                  </div>
                </TiltWrapper>
              ))}
            </motion.div>
          </div>
        </motion.div>

        {/* ================= SCENE 3: EVENTS ================= */}
        <motion.div
          style={{ opacity: eventsOpacity, scale: eventsScale, y: eventsY, pointerEvents: eventsPointerEvents }}
          className="absolute inset-0 w-full h-full flex flex-col items-center justify-center p-6 md:p-12 z-20 bg-transparent"
        >
          <div className="relative z-10 w-full max-w-6xl mx-auto space-y-8 md:space-y-10 -translate-y-3 md:-translate-y-4">
            <div className="text-center">
              <h2 className="text-4xl md:text-6xl font-serif text-[#b03a5b] mb-4">The Celebrations</h2>
              <div className="h-[1px] w-24 bg-[#c9a661] mx-auto"></div>
            </div>

            <div className="grid md:grid-cols-2 gap-12 md:gap-24 relative">
              <div className="text-center md:text-right space-y-4">
                <h3 className="text-2xl font-serif text-[#9a6b14] italic">Sangheet Sandhya</h3>
                <div className="text-[#9a6b14] uppercase tracking-widest text-xs space-y-2 py-4">
                  <p>Thursday, February 11th, 2027</p>
                  <p className="max-w-xs mx-auto md:ml-auto md:mr-0 leading-relaxed">
                    41 Samaj vadi, Ambapur - Koba Approach Rd, Ambapur, Gujarat 382419, India
                  </p>
                  <div className="pt-1.5 flex justify-center md:justify-end">
                    <a
                      href="https://maps.app.goo.gl/ZMQ4GCV91SCbMMGe8"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#fbf4e8]/90 hover:bg-[#7a2640] text-[#7a2640] hover:text-[#fbf4e8] border border-[#c9a661] hover:border-[#7a2640] shadow-sm transition-all duration-300 hover:-translate-y-0.5 text-[11px] uppercase tracking-[0.18em] font-semibold"
                    >
                      <MapPin size={12} />
                      <span>Directions</span>
                    </a>
                  </div>
                </div>
                <p className="text-[#9a6b14] text-sm font-light">
                  6:00 PM: Dinner followed by a<br />Live Concert & Dancing
                </p>
              </div>

              <div className="hidden md:block absolute left-1/2 top-1/4 bottom-1/4 w-[1px] bg-[#c9a661]/40 -translate-x-1/2"></div>

              <div className="text-center md:text-left space-y-4">
                <h3 className="text-2xl font-serif text-[#9a6b14] italic">The Wedding Ceremony</h3>
                <div className="text-[#9a6b14] uppercase tracking-widest text-xs space-y-2 py-4">
                  <p>Friday, February 12th, 2027</p>
                  <p className="max-w-xs mx-auto md:ml-0 md:mr-auto leading-relaxed">
                    Zodiac Party Plot. Temple, Shaligram Lakeview Lane, behind Vaishnodevi Circle, opposite AUDA Garden, Khoraj, Gujarat 382501 / 382421, India
                  </p>
                  <div className="pt-1.5 flex justify-center md:justify-start">
                    <a
                      href="https://maps.app.goo.gl/QEF3PbwNwDoNh5YXA"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#fbf4e8]/90 hover:bg-[#7a2640] text-[#7a2640] hover:text-[#fbf4e8] border border-[#c9a661] hover:border-[#7a2640] shadow-sm transition-all duration-300 hover:-translate-y-0.5 text-[11px] uppercase tracking-[0.18em] font-semibold"
                    >
                      <MapPin size={12} />
                      <span>Directions</span>
                    </a>
                  </div>
                </div>
                <p className="text-[#9a6b14] text-sm font-light leading-relaxed">
                  - 4:00 PM: Baraat Welcome<br />
                  - Wedding Ceremony to follow<br />
                  - Dinner & Celebrations thereafter
                </p>
              </div>
            </div>

            <div className="text-center -mt-2 pt-0 md:pt-2">
              <p className="text-[#9a6b14] font-serif italic text-lg mb-1.5">With Blessings From:</p>
              <p className="uppercase tracking-[0.2em] text-xs text-[#9a6b14] font-semibold">Mrs. Kantaben Patel & Late Mr. Amrutbhai Patel</p>
            </div>
          </div>
        </motion.div>

        {/* ================= SCENE 4: POV GALLERY & QR CAMERA ================= */}
        <motion.div
          id="pov"
          style={{ opacity: galleryOpacity, scale: galleryScale, y: galleryY, pointerEvents: galleryPointerEvents }}
          className="absolute inset-0 w-full h-full flex flex-col items-center justify-center p-6 md:p-12 z-30 bg-transparent"
        >
          <div className="absolute top-20 md:top-24 left-6 right-6 md:left-12 md:right-12 flex flex-wrap justify-between items-center gap-4 z-30">
            <div>
              <div className="flex items-center gap-3">
                <h2 className="text-3xl md:text-5xl font-serif text-[#b03a5b]">Guest POV</h2>
                {qrLandingBanner && (
                  <span className="px-3 py-1 bg-amber-500/20 border border-amber-600/50 text-amber-900 text-xs rounded-full font-medium flex items-center gap-1 backdrop-blur-sm">
                    <Sparkles size={12} /> QR Active
                  </span>
                )}
              </div>
              <p className="text-[#9a6b14] text-xs md:text-sm mt-1">
                Snap photos on your disposable camera or scan the venue QR. Photos develop automatically on <span className="text-[#b03a5b] font-medium">February 13th, 2027</span>.
              </p>
            </div>

            <div className="flex items-center gap-3 md:gap-4">
              <button
                onClick={() => setIsQrModalOpen(true)}
                className="px-3.5 py-2 bg-[#7a2640]/80 hover:bg-[#8f3150] text-[#fbf4e8] rounded-full border border-[#a9781f]/60 backdrop-blur-sm text-xs uppercase tracking-wider font-semibold flex items-center gap-2 transition-all shadow-md"
              >
                <QrCode size={15} />
                <span>QR Code Pass</span>
              </button>

              <div className="flex items-center gap-2 bg-[#4a1428]/70 backdrop-blur-sm px-3 py-1.5 rounded-full border border-[#a8486a]/70">
                <span className="text-[11px] text-[#f0e2cf] tracking-wider uppercase font-semibold">Demo Reveal</span>
                <button
                  onClick={() => setDemoReveal(!demoReveal)}
                  className={`relative inline-flex h-5 w-10 items-center rounded-full transition-colors ${demoReveal ? 'bg-[#f0e2cf]' : 'bg-[#a8486a]'}`}
                  aria-label="Toggle Demo Photo Reveal"
                >
                  <span className={`inline-block h-3.5 w-3.5 transform rounded-full bg-[#4a1428] transition ${demoReveal ? 'translate-x-5' : 'translate-x-1'}`} />
                </button>
              </div>
            </div>
          </div>

          <div className="w-full flex flex-col md:flex-row items-center h-[68vh] gap-8 mt-24 md:mt-12 relative">
            {/* Disposable Camera Interactive Card */}
            <div className="w-full md:w-1/3 flex-shrink-0 flex justify-center md:justify-start z-30">
              <TiltWrapper className="w-full max-w-sm">
                <div className={`bg-[#8f3150]/95 backdrop-blur-md rounded-3xl overflow-hidden shadow-2xl relative border transition-all duration-500 ${cameraPulse ? 'border-amber-300 ring-4 ring-amber-400/20' : 'border-[#8a5a3a]'}`}>
                  <div className="absolute top-4 right-4 w-12 h-12 rounded-full bg-[#7a2640] border-2 border-[#a8486a] shadow-inner flex items-center justify-center">
                    <div className="w-5 h-5 rounded-full bg-amber-100/20 blur-[1px]"></div>
                  </div>
                  <div className="absolute top-4 left-4 flex items-center gap-2">
                    <div className="w-14 h-7 rounded bg-[#7a2640] border-2 border-[#a8486a] shadow-inner"></div>
                    <button
                      onClick={() => setIsQrModalOpen(true)}
                      title="Show QR Code for Guests"
                      className="p-1.5 rounded-lg bg-[#7a2640]/80 border border-[#a8486a] text-[#e0c9a6] hover:text-white transition-colors"
                    >
                      <QrCode size={16} />
                    </button>
                  </div>

                  <div className="p-8 pt-20 pb-10 flex flex-col items-center text-center relative z-10">
                    <h3 className="font-serif text-3xl mb-1 text-[#fbf4e8]">Flash & Snap</h3>
                    <p className="text-[10px] text-[#c9a661] tracking-[0.2em] uppercase mb-2 font-bold">{photosRemaining} Shots Remaining</p>
                    <p className="text-[11px] text-[#c9a661] font-serif italic mb-6">
                      Tap lens to capture or upload from phone
                    </p>

                    <div
                      className="relative group cursor-pointer"
                      onClick={() => !isUploading && photosRemaining > 0 && fileInputRef.current?.click()}
                    >
                      <div className={`w-32 h-32 rounded-full border-4 border-[#8a5a3a] flex items-center justify-center transition-all duration-300 shadow-inner ${photosRemaining > 0 ? 'group-hover:border-[#e0c9a6] bg-[#a8486a]' : 'opacity-50'}`}>
                        <div className={`w-24 h-24 rounded-full bg-[#7a2640] flex items-center justify-center shadow-xl transition-transform duration-300 ${photosRemaining > 0 ? 'group-hover:scale-105 active:scale-95' : ''}`}>
                          {isUploading ? (
                            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-white"></div>
                          ) : (
                            <Camera size={40} className="text-[#e0c9a6] group-hover:text-white transition-colors" />
                          )}
                        </div>
                      </div>
                      <input
                        type="file"
                        accept="image/*"
                        ref={fileInputRef}
                        onChange={handlePhotoUpload}
                        className="hidden"
                      />
                    </div>

                    <div className="mt-6 pt-4 border-t border-[#a8486a]/60 w-full flex items-center justify-between text-[11px] text-[#c9a661]">
                      <span>Reveals: Feb 13, 2027</span>
                      <button
                        onClick={() => setIsQrModalOpen(true)}
                        className="underline hover:text-[#f0e2cf] transition-colors flex items-center gap-1"
                      >
                        <QrCode size={12} /> Share QR
                      </button>
                    </div>
                  </div>
                </div>
              </TiltWrapper>
            </div>

            {/* Developing Polaroid Strip Gallery */}
            <div className="w-full md:w-2/3 h-full relative overflow-hidden flex items-center justify-start rounded-xl">
              {photos.length === 0 ? (
                <div className="w-full flex flex-col items-center justify-center opacity-75 text-[#9a6b14] h-full border border-dashed border-[#c9a661] rounded-xl bg-white/30 backdrop-blur-xs">
                  <ImageIcon size={48} className="mb-4 opacity-70" />
                  <p className="font-serif italic text-xl">Waiting for the first snap...</p>
                </div>
              ) : (
                <motion.div
                  style={{ x: galleryPhotosX }}
                  className="flex gap-6 items-center px-6 md:px-4 absolute left-0"
                >
                  {photos.map((photo, index) => (
                    <div
                      key={photo.id}
                      className={`relative w-60 md:w-72 flex-shrink-0 bg-[#fbf4e8] p-4 pb-14 shadow-2xl rounded-sm transition-all duration-700 ${
                        index % 2 === 0 ? 'rotate-2 md:translate-y-3' : '-rotate-2 md:-translate-y-3'
                      } ${!isRevealed ? 'grayscale opacity-90' : 'hover:scale-105 hover:z-50 hover:shadow-[0_20px_50px_rgba(0,0,0,0.5)] cursor-pointer'}`}
                    >
                      <div className="w-full aspect-[3/4] bg-[#7a2640] overflow-hidden rounded relative">
                        <img
                          src={photo.imageData}
                          alt="POV Snap"
                          className={`w-full h-full object-cover transition-all duration-1000 ${
                            isRevealed ? 'filter-none scale-100' : 'blur-xl scale-110'
                          }`}
                        />
                        {!isRevealed && (
                          <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#4a1428]/45 p-4 text-center">
                            <span className="text-[#f0e2cf] font-serif italic tracking-widest animate-pulse text-base">Developing...</span>
                            <span className="text-[10px] uppercase tracking-widest text-[#c9a661] mt-2">Unlocks Feb 13, 2027</span>
                          </div>
                        )}
                      </div>
                      <div className="absolute bottom-3.5 left-0 w-full text-center px-4 flex justify-between items-center text-[#a8486a]">
                        <span className="font-serif italic text-sm truncate">
                          {photo.caption || 'Wedding POV'}
                        </span>
                        <span className="font-serif text-xs opacity-75">#{index + 1}</span>
                      </div>
                    </div>
                  ))}
                </motion.div>
              )}
            </div>
          </div>
        </motion.div>

        {/* ================= SCENE 5: RSVP ================= */}
        <motion.div
          style={{ opacity: rsvpOpacity, scale: rsvpScale, y: rsvpY, pointerEvents: rsvpPointerEvents }}
          className="absolute inset-0 w-full h-full overflow-y-auto overflow-x-hidden pt-20 pb-24 px-4 sm:px-6 z-40 bg-transparent"
        >
          <div className="min-h-full w-full flex flex-col items-center justify-center">
            <div className="relative z-10 w-full max-w-lg my-auto">
              <div className="text-center mb-3.5">
                <h2 className="text-4xl md:text-5xl font-serif text-[#b03a5b] leading-none mb-0.5">RSVP</h2>
                <p className="font-serif italic text-xl md:text-2xl text-[#7a2640] mb-1">You're Invited</p>
                <p className="text-[#9a6b14] font-serif italic text-sm md:text-base mb-1">Your blessings are the most precious gift.</p>
                <p className="text-[#9a6b14] tracking-widest uppercase text-[11px] font-semibold">Kindly RSVP by December 31, 2026</p>

                {/* Live Wedding Countdown */}
                <div className="mt-2.5 inline-grid grid-cols-4 gap-2 sm:gap-3 bg-[#4a1428]/65 backdrop-blur-md border border-white/15 rounded-lg px-3.5 py-2 shadow-xl">
                  {[
                    { label: 'Days', value: countdown.days },
                    { label: 'Hours', value: String(countdown.hours).padStart(2, '0') },
                    { label: 'Mins', value: String(countdown.minutes).padStart(2, '0') },
                    { label: 'Secs', value: String(countdown.seconds).padStart(2, '0') },
                  ].map((unit) => (
                    <div key={unit.label} className="px-2 sm:px-2.5 text-center">
                      <div className="font-serif text-lg sm:text-xl text-white font-semibold leading-none">
                        {unit.value}
                      </div>
                      <div className="text-[9px] uppercase tracking-[0.2em] text-[#e0c9a6] mt-0.5">
                        {unit.label}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <TiltWrapper className="w-full">
                <form onSubmit={handleRsvpSubmit} className="bg-[#fbf4e8] p-4 sm:p-6 rounded-sm shadow-2xl space-y-3 relative overflow-hidden border border-[#f0e2cf]">
                  <div className="absolute inset-0 opacity-[0.03] pointer-events-none" style={{ backgroundImage: 'url("data:image/svg+xml,%3Csvg viewBox=%220 0 200 200%22 xmlns=%22http://www.w3.org/2000/svg%22%3E%3Cfilter id=%22noiseFilter%22%3E%3CfeTurbulence type=%22fractalNoise%22 baseFrequency=%220.65%22 numOctaves=%223%22 stitchTiles=%22stitch%22/%3E%3C/filter%3E%3Crect width=%22100%25%22 height=%22100%25%22 filter=%22url(%23noiseFilter)%22/%3E%3C/svg%3E")' }}></div>

                  <p className="text-xs sm:text-[13px] font-serif italic text-[#8a5a3a] leading-snug bg-[#f5ead8]/70 border-l-2 border-[#c9a661] px-3 py-2 rounded-r-sm">
                    Please enter first and last name of one member of your party below. If you're responding for you and a guest (or your family), please include them in the number of people attending. Kindly only RSVP once for your party.
                  </p>

                  <div>
                    <label className="block text-xs font-bold uppercase tracking-widest text-[#a9781f] mb-1 flex items-center gap-2">
                      <User size={14} /> Full Name
                    </label>
                    <input
                      required type="text" value={rsvpForm.name} onChange={(e) => setRsvpForm({ ...rsvpForm, name: e.target.value })}
                      className="w-full px-0 py-1 bg-transparent border-b-2 border-[#e0c9a6] focus:border-[#8f3150] focus:outline-none transition-colors text-[#7a2640] text-base sm:text-lg font-serif placeholder:text-[#e0c9a6] placeholder:italic"
                      placeholder="Jane Doe"
                    />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
                    <div>
                      <label className="block text-[10.5px] sm:text-[11px] font-bold uppercase tracking-[0.11em] text-[#a9781f] mb-1 whitespace-nowrap">
                        Guests Attending Sangheet
                      </label>
                      <input
                        required type="number" min="0" max="15" value={rsvpForm.sangeetGuests} onChange={(e) => setRsvpForm({ ...rsvpForm, sangeetGuests: e.target.value })}
                        className="w-full px-0 py-1.5 bg-transparent border-b-2 border-[#e0c9a6] focus:border-[#8f3150] focus:outline-none transition-colors text-[#7a2640] text-base font-sans placeholder:text-[#e0c9a6] placeholder:italic text-center"
                        placeholder="_____"
                      />
                    </div>
                    <div>
                      <label className="block text-[10.5px] sm:text-[11px] font-bold uppercase tracking-[0.11em] text-[#a9781f] mb-1 whitespace-nowrap">
                        Guests Attending Wedding
                      </label>
                      <input
                        required type="number" min="0" max="15" value={rsvpForm.weddingGuests} onChange={(e) => setRsvpForm({ ...rsvpForm, weddingGuests: e.target.value })}
                        className="w-full px-0 py-1.5 bg-transparent border-b-2 border-[#e0c9a6] focus:border-[#8f3150] focus:outline-none transition-colors text-[#7a2640] text-base font-sans placeholder:text-[#e0c9a6] placeholder:italic text-center"
                        placeholder="_____"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold uppercase tracking-widest text-[#a9781f] mb-1 flex items-center gap-2">
                      <MessageCircle size={14} /> WhatsApp Phone Number (For RSVP Confirmation)
                    </label>
                    <input
                      required type="tel" value={rsvpForm.whatsapp} onChange={(e) => setRsvpForm({ ...rsvpForm, whatsapp: e.target.value })}
                      className="w-full px-0 py-1.5 bg-transparent border-b-2 border-[#e0c9a6] focus:border-[#8f3150] focus:outline-none transition-colors text-[#7a2640] text-base font-sans placeholder:text-[#e0c9a6] placeholder:italic"
                      placeholder="+1 (555) 123-4567 or +91 98765 43210"
                    />
                    <p className="text-[11px] text-[#8a5a3a] font-serif italic mt-1 leading-snug">
                      Please enter your WhatsApp phone number including your country code (e.g., +1 for Canada/US, +91 for India) so we can send your RSVP confirmation via WhatsApp.
                    </p>
                  </div>

                  <button
                    type="submit"
                    className="w-full bg-[#7a2640] text-[#fbf4e8] py-3.5 mt-2 hover:bg-[#8f3150] transition-all font-serif tracking-widest uppercase text-sm font-semibold hover:shadow-xl hover:-translate-y-1 active:translate-y-0 flex items-center justify-center gap-2"
                  >
                    <MessageCircle size={16} />
                    <span>Send via WhatsApp</span>
                  </button>
                </form>
              </TiltWrapper>

              <div className="text-center mt-3.5 text-[#9a6b14] text-xs tracking-[0.2em] uppercase">
                meghawithdhruv@gmail.com
              </div>
            </div>
          </div>
        </motion.div>

      </div>
    </div>
  );
}
