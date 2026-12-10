import { forwardRef } from "react";
import type { IconProps, IconWeight } from "@phosphor-icons/react";
import {
  /* phosphor:start */
  Airplane as PAirplane,
  AirplaneLanding as PAirplaneLanding,
  AirplaneTakeoff as PAirplaneTakeoff,
  AirplaneTilt as PAirplaneTilt,
  ArrowCounterClockwise as PArrowCounterClockwise,
  ArrowLeft as PArrowLeft,
  ArrowRight as PArrowRight,
  ArrowSquareOut as PArrowSquareOut,
  ArrowsClockwise as PArrowsClockwise,
  ArrowsDownUp as PArrowsDownUp,
  ArrowsLeftRight as PArrowsLeftRight,
  ArrowsOutSimple as PArrowsOutSimple,
  Barcode as PBarcode,
  Bed as PBed,
  Bell as PBell,
  Broadcast as PBroadcast,
  Bus as PBus,
  CalendarDots as PCalendarDots,
  CalendarPlus as PCalendarPlus,
  Camera as PCamera,
  Car as PCar,
  CaretDown as PCaretDown,
  CaretLeft as PCaretLeft,
  CaretRight as PCaretRight,
  ChartBar as PChartBar,
  Check as PCheck,
  CheckCircle as PCheckCircle,
  CheckSquareOffset as PCheckSquareOffset,
  CircleNotch as PCircleNotch,
  Clock as PClock,
  Cloud as PCloud,
  CloudArrowDown as PCloudArrowDown,
  CloudFog as PCloudFog,
  CloudLightning as PCloudLightning,
  CloudMoon as PCloudMoon,
  CloudRain as PCloudRain,
  CloudSnow as PCloudSnow,
  CloudSun as PCloudSun,
  Coffee as PCoffee,
  Compass as PCompass,
  Copy as PCopy,
  Crosshair as PCrosshair,
  Crown as PCrown,
  CurrencyCircleDollar as PCurrencyCircleDollar,
  DeviceMobile as PDeviceMobile,
  Door as PDoor,
  DotsSixVertical as PDotsSixVertical,
  DotsThree as PDotsThree,
  DotsThreeOutline as PDotsThreeOutline,
  DownloadSimple as PDownloadSimple,
  Drop as PDrop,
  FileText as PFileText,
  Flag as PFlag,
  Flashlight as PFlashlight,
  ForkKnife as PForkKnife,
  GearSix as PGearSix,
  Globe as PGlobe,
  GpsFix as PGpsFix,
  HandCoins as PHandCoins,
  Hourglass as PHourglass,
  House as PHouse,
  ImageSquare as PImageSquare,
  Images as PImages,
  Info as PInfo,
  SidebarSimple as PSidebarSimple,
  ArrowsOutCardinal as PArrowsOutCardinal,
  ArrowClockwise as PArrowClockwise,
  Lightbulb as PLightbulb,
  Keyboard as PKeyboard,
  ListChecks as PListChecks,
  LockSimple as PLockSimple,
  MagnifyingGlass as PMagnifyingGlass,
  MapPin as PMapPin,
  MapPinArea as PMapPinArea,
  MapTrifold as PMapTrifold,
  Moon as PMoon,
  Mountains as PMountains,
  NavigationArrow as PNavigationArrow,
  PaperPlaneTilt as PPaperPlaneTilt,
  Path as PPath,
  Pause as PPause,
  PencilSimple as PPencilSimple,
  PersonSimpleWalk as PPersonSimpleWalk,
  Phone as PPhone,
  Play as PPlay,
  Plus as PPlus,
  QrCode as PQrCode,
  Receipt as PReceipt,
  Scan as PScan,
  SealCheck as PSealCheck,
  Seat as PSeat,
  ShareNetwork as PShareNetwork,
  ShoppingBag as PShoppingBag,
  SignOut as PSignOut,
  Signpost as PSignpost,
  SortAscending as PSortAscending,
  Sparkle as PSparkle,
  Star as PStar,
  Storefront as PStorefront,
  SuitcaseRolling as PSuitcaseRolling,
  Sun as PSun,
  SunDim as PSunDim,
  Thermometer as PThermometer,
  Ticket as PTicket,
  Timer as PTimer,
  Train as PTrain,
  Trash as PTrash,
  Trophy as PTrophy,
  Umbrella as PUmbrella,
  User as PUser,
  UserMinus as PUserMinus,
  Users as PUsers,
  Wallet as PWallet,
  Warning as PWarning,
  WifiSlash as PWifiSlash,
  Wind as PWind,
  Hoodie as PHoodie,
  Snowflake as PSnowflake,
  Sunglasses as PSunglasses,
  SunHorizon as PSunHorizon,
  ThermometerCold as PThermometerCold,
  ThermometerHot as PThermometerHot,
  X as PX,
  Backspace as PBackspace,
  Minus as PMinus,
  ClockCounterClockwise as PClockCounterClockwise,
  /* phosphor:end */
} from "@/components/icon-data";

export type { IconProps };
export type AppIcon = React.ForwardRefExoticComponent<IconProps & React.RefAttributes<SVGSVGElement>>;

/**
 * 앱 공통 아이콘: 기본 24px, regular 두께.
 * 모양 데이터는 쓰는 두께만 담은 icon-data.ts (scripts/gen-icons.cjs 로 생성)를 쓴다.
 */
function icon(weights: Map<IconWeight, React.ReactElement>, defaults: IconProps = {}): AppIcon {
  const C = forwardRef<SVGSVGElement, IconProps>((props, ref) => {
    const { alt, color = "currentColor", size = 24, weight = "regular", mirrored = false, children, ...rest } = { ...defaults, ...props };
    return (
      <svg ref={ref} xmlns="http://www.w3.org/2000/svg" width={size} height={size} fill={color} viewBox="0 0 256 256" transform={mirrored ? "scale(-1, 1)" : undefined} {...rest}>
        {!!alt && <title>{alt}</title>}
        {children}
        {weights.get(weight) ?? weights.get("regular")}
      </svg>
    );
  });
  C.displayName = "Icon";
  return C;
}

export const ArrowDownUp = /*#__PURE__*/ icon(PArrowsDownUp);
export const ArrowsLeftRight = /*#__PURE__*/ icon(PArrowsLeftRight);
export const ArrowDownWideNarrow = /*#__PURE__*/ icon(PSortAscending);
export const ArrowLeft = /*#__PURE__*/ icon(PArrowLeft);
export const ArrowRight = /*#__PURE__*/ icon(PArrowRight);
export const BarChart3 = /*#__PURE__*/ icon(PChartBar);
export const Bell = /*#__PURE__*/ icon(PBell);
export const Bus = /*#__PURE__*/ icon(PBus);
export const CalendarDays = /*#__PURE__*/ icon(PCalendarDots);
export const CalendarPlus = /*#__PURE__*/ icon(PCalendarPlus);
export const Camera = /*#__PURE__*/ icon(PCamera);
export const Car = /*#__PURE__*/ icon(PCar);
export const Check = /*#__PURE__*/ icon(PCheck, { weight: "bold" });
export const ChevronDown = /*#__PURE__*/ icon(PCaretDown, { weight: "bold" });
export const ChevronLeft = /*#__PURE__*/ icon(PCaretLeft, { weight: "bold" });
export const ChevronRight = /*#__PURE__*/ icon(PCaretRight, { weight: "bold" });
export const CircleDollarSign = /*#__PURE__*/ icon(PCurrencyCircleDollar);
export const Clock = /*#__PURE__*/ icon(PClock);
export const CloudDownload = /*#__PURE__*/ icon(PCloudArrowDown);
export const Copy = /*#__PURE__*/ icon(PCopy);
export const Crosshair = /*#__PURE__*/ icon(PCrosshair);
export const Crown = /*#__PURE__*/ icon(PCrown, { weight: "fill" });
export const Download = /*#__PURE__*/ icon(PDownloadSimple);
export const ExternalLink = /*#__PURE__*/ icon(PArrowSquareOut);
export const FileText = /*#__PURE__*/ icon(PFileText);
export const Flag = /*#__PURE__*/ icon(PFlag);
export const Footprints = /*#__PURE__*/ icon(PPersonSimpleWalk);
export const Globe = /*#__PURE__*/ icon(PGlobe);
export const GripVertical = /*#__PURE__*/ icon(PDotsSixVertical, {
  weight: "bold",
});
export const HandCoins = /*#__PURE__*/ icon(PHandCoins);
export const ListChecks = /*#__PURE__*/ icon(PListChecks);
export const Loader2 = /*#__PURE__*/ icon(PCircleNotch, { weight: "bold" });
export const LocateFixed = /*#__PURE__*/ icon(PGpsFix);
export const Lock = /*#__PURE__*/ icon(PLockSimple);
export const LogOut = /*#__PURE__*/ icon(PSignOut);
export const Map = /*#__PURE__*/ icon(PMapTrifold);
export const MapPin = /*#__PURE__*/ icon(PMapPin);
export const MapPinned = /*#__PURE__*/ icon(PMapPinArea);
export const MoreHorizontal = /*#__PURE__*/ icon(PDotsThree, {
  weight: "bold",
});
export const Navigation = /*#__PURE__*/ icon(PNavigationArrow);
export const Pencil = /*#__PURE__*/ icon(PPencilSimple);
export const Phone = /*#__PURE__*/ icon(PPhone);
export const Plane = /*#__PURE__*/ icon(PAirplaneTilt);
export const PlaneLanding = /*#__PURE__*/ icon(PAirplaneLanding);
export const PlaneTakeoff = /*#__PURE__*/ icon(PAirplaneTakeoff);
export const Plus = /*#__PURE__*/ icon(PPlus, { weight: "bold" });
export const Radar = /*#__PURE__*/ icon(PBroadcast);
export const Receipt = /*#__PURE__*/ icon(PReceipt);
export const RefreshCw = /*#__PURE__*/ icon(PArrowsClockwise);
export const Search = /*#__PURE__*/ icon(PMagnifyingGlass);
export const Send = /*#__PURE__*/ icon(PPaperPlaneTilt);
export const Settings = /*#__PURE__*/ icon(PGearSix);
export const Share2 = /*#__PURE__*/ icon(PShareNetwork);
export const Sparkles = /*#__PURE__*/ icon(PSparkle, { weight: "fill" });
export const Star = /*#__PURE__*/ icon(PStar);
export const Ticket = /*#__PURE__*/ icon(PTicket);
export const TrainFront = /*#__PURE__*/ icon(PTrain);
export const Trash2 = /*#__PURE__*/ icon(PTrash);
export const Trophy = /*#__PURE__*/ icon(PTrophy);
export const Umbrella = /*#__PURE__*/ icon(PUmbrella);
export const User = /*#__PURE__*/ icon(PUser);
export const UserMinus = /*#__PURE__*/ icon(PUserMinus);
export const Users = /*#__PURE__*/ icon(PUsers);
export const Vote = /*#__PURE__*/ icon(PCheckSquareOffset);
export const Wallet = /*#__PURE__*/ icon(PWallet);
export const WifiOff = /*#__PURE__*/ icon(PWifiSlash);
export const X = /*#__PURE__*/ icon(PX, { weight: "bold" });

// 신규
export const Images = /*#__PURE__*/ icon(PImages);
export const ImageSquare = /*#__PURE__*/ icon(PImageSquare);
export const House = /*#__PURE__*/ icon(PHouse);
export const ForkKnife = /*#__PURE__*/ icon(PForkKnife);
export const Bed = /*#__PURE__*/ icon(PBed);
export const Coffee = /*#__PURE__*/ icon(PCoffee);
export const QrCode = /*#__PURE__*/ icon(PQrCode);
export const Barcode = /*#__PURE__*/ icon(PBarcode);
export const Play = /*#__PURE__*/ icon(PPlay, { weight: "fill" });
export const Pause = /*#__PURE__*/ icon(PPause, { weight: "fill" });
export const Replay = /*#__PURE__*/ icon(PArrowCounterClockwise, {
  weight: "bold",
});
export const Path = /*#__PURE__*/ icon(PPath);
export const Signpost = /*#__PURE__*/ icon(PSignpost);
export const Storefront = /*#__PURE__*/ icon(PStorefront);
export const ShoppingBag = /*#__PURE__*/ icon(PShoppingBag);
export const Scan = /*#__PURE__*/ icon(PScan);
export const Timer = /*#__PURE__*/ icon(PTimer);
export const Door = /*#__PURE__*/ icon(PDoor);
export const Warning = /*#__PURE__*/ icon(PWarning);
export const Info = /*#__PURE__*/ icon(PInfo);
export const Move = /*#__PURE__*/ icon(PArrowsOutCardinal, { weight: "bold" });
export const RotateCw = /*#__PURE__*/ icon(PArrowClockwise, { weight: "bold" });
export const SidebarSimple = /*#__PURE__*/ icon(PSidebarSimple);
export const Lightbulb = /*#__PURE__*/ icon(PLightbulb, { weight: "fill" });
export const Compass = /*#__PURE__*/ icon(PCompass);
export const Thermometer = /*#__PURE__*/ icon(PThermometer);
export const Drop = /*#__PURE__*/ icon(PDrop);
export const Wind = /*#__PURE__*/ icon(PWind);
export const Sun = /*#__PURE__*/ icon(PSun);
export const Moon = /*#__PURE__*/ icon(PMoon);
export const Cloud = /*#__PURE__*/ icon(PCloud);
export const CloudSun = /*#__PURE__*/ icon(PCloudSun);
export const CloudMoon = /*#__PURE__*/ icon(PCloudMoon);
export const CloudRain = /*#__PURE__*/ icon(PCloudRain);
export const CloudSnow = /*#__PURE__*/ icon(PCloudSnow);
export const CloudLightning = /*#__PURE__*/ icon(PCloudLightning);
export const CloudFog = /*#__PURE__*/ icon(PCloudFog);
export const Mountains = /*#__PURE__*/ icon(PMountains);
export const SealCheck = /*#__PURE__*/ icon(PSealCheck);
export const DeviceMobile = /*#__PURE__*/ icon(PDeviceMobile);
export const SunHorizon = /*#__PURE__*/ icon(PSunHorizon);
export const Snowflake = /*#__PURE__*/ icon(PSnowflake);
export const ThermometerHot = /*#__PURE__*/ icon(PThermometerHot);
export const ThermometerCold = /*#__PURE__*/ icon(PThermometerCold);
export const Sunglasses = /*#__PURE__*/ icon(PSunglasses);
export const Hoodie = /*#__PURE__*/ icon(PHoodie);
export const CheckCircle = /*#__PURE__*/ icon(PCheckCircle, { weight: "fill" });
export const Airplane = /*#__PURE__*/ icon(PAirplane, { weight: "fill" });
export const Expand = /*#__PURE__*/ icon(PArrowsOutSimple, { weight: "bold" });
export const Flashlight = /*#__PURE__*/ icon(PFlashlight);
export const Hourglass = /*#__PURE__*/ icon(PHourglass);
export const Keyboard = /*#__PURE__*/ icon(PKeyboard);
export const Seat = /*#__PURE__*/ icon(PSeat);
export const Suitcase = /*#__PURE__*/ icon(PSuitcaseRolling);
export const SunDim = /*#__PURE__*/ icon(PSunDim);
export const Backspace = /*#__PURE__*/ icon(PBackspace);
export const Minus = /*#__PURE__*/ icon(PMinus, { weight: "bold" });
export const History = /*#__PURE__*/ icon(PClockCounterClockwise);

/** 탭바처럼 활성 상태에 채움 아이콘이 필요한 곳에서 사용 */
export const NavIcons = {
  map: icon(PMapTrifold),
  schedule: icon(PCalendarDots),
  album: icon(PImages),
  expenses: icon(PWallet),
  more: icon(PDotsThreeOutline),
} as const;
