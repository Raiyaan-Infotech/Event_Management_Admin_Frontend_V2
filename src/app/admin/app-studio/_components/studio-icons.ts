import {
    ArrowLeft, ArrowRight, Award, Bell, Briefcase, Cake, Calendar, CalendarDays, Camera, Car, Check, ChevronLeft,
    ChevronRight, Clock, Crown, Download, Eye, FileText, Flower2, Gem, Gift, Globe, Heart, Home, Hotel, Image, Info, Link,
    Lock, Mail, Map, MapPin, Menu, MessageCircle, Mic, Moon, Music, Navigation, PartyPopper, Phone, Plane, Play, Plus,
    QrCode, ScanLine, Search, Send, Settings, Share2, ShoppingBag, Sparkles, Star, Sun, Ticket, Upload, User, UserRound,
    Users, Utensils, Video, Wine, X, type LucideIcon,
} from 'lucide-react';

/**
 * The built-in icons of App Studio (2026-12-22). The names are the backend's list
 * (appStudioCatalog.js, BUILTIN_ICONS): a design stores the name. Add an icon in both.
 */
export const BUILTIN_ICONS: Record<string, LucideIcon> = {
    home: Home, menu: Menu, search: Search, plus: Plus, check: Check, x: X, info: Info, settings: Settings, bell: Bell,
    star: Star, heart: Heart, gift: Gift, music: Music, video: Video, image: Image, camera: Camera, calendar: Calendar,
    'calendar-days': CalendarDays, clock: Clock, 'map-pin': MapPin, map: Map, navigation: Navigation, car: Car,
    plane: Plane, hotel: Hotel, users: Users, user: User, 'user-round': UserRound, phone: Phone, mail: Mail,
    'message-circle': MessageCircle, send: Send, 'share-2': Share2, link: Link, globe: Globe, ticket: Ticket,
    'scan-line': ScanLine, 'qr-code': QrCode, download: Download, upload: Upload, 'arrow-left': ArrowLeft,
    'arrow-right': ArrowRight, 'chevron-left': ChevronLeft, 'chevron-right': ChevronRight, eye: Eye, lock: Lock, sun: Sun,
    moon: Moon, sparkles: Sparkles, 'party-popper': PartyPopper, cake: Cake, utensils: Utensils, wine: Wine, mic: Mic,
    play: Play, 'file-text': FileText, 'shopping-bag': ShoppingBag, award: Award, briefcase: Briefcase,
    'flower-2': Flower2, crown: Crown, gem: Gem,
};
