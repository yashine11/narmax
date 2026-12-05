import { memo, useId } from 'react';

/**
 * Brand Logo component featuring the Crown King Shield Emblem
 * dusted with winter snow caps and subtle frost highlights.
 */
function Logo({ className = 'h-9 w-9', withBackground = true, ...props }) {
  const uid = useId();
  const goldId = `narmax-gold-${uid}`;
  const snowId = `narmax-snow-${uid}`;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 2000 2000"
      className={`shrink-0 select-none ${className}`}
      aria-label="NARMAX Logo"
      role="img"
      {...props}
    >
      <defs>
        <linearGradient id={goldId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#E0B653" />
          <stop offset="50%" stopColor="#D4A94C" />
          <stop offset="100%" stopColor="#C99C3F" />
        </linearGradient>
        <linearGradient id={snowId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="68%" stopColor="#F2F8FF" />
          <stop offset="100%" stopColor="#CBE4FF" />
        </linearGradient>
      </defs>

      {/* Dark winter rounded background plate */}
      {withBackground && <rect width="2000" height="2000" rx="360" fill="#060b12" />}

      {/* Ambient falling snow dots on plate */}
      <g opacity="0.88" fill="#FFFFFF">
        <circle cx="340" cy="340" r="24" opacity="0.7" />
        <circle cx="1680" cy="290" r="22" opacity="0.75" />
        <circle cx="290" cy="1080" r="18" opacity="0.5" />
        <circle cx="1710" cy="960" r="20" opacity="0.55" />
        <circle cx="420" cy="1620" r="20" opacity="0.6" />
        <circle cx="1590" cy="1600" r="24" opacity="0.65" />
      </g>

      {/* Crown + Shield */}
      <g>
        <path
          d="M1494 831
          L1433 809 L1371 791 L1238 764 L1103 750
          L970 748 L863 754 L745 770 L633 795
          L510 832 L507 835 L508 1203
          L516 1242 L531 1282 L566 1338 L591 1366
          L623 1395 L810 1533 L1000 1661
          L1128 1577 L1343 1423 L1390 1384
          L1421 1353 L1456 1306 L1477 1264
          L1490 1219 L1494 1193 Z

          M1463 862 L1468 866 L1468 1193
          L1457 1245 L1447 1270 L1430 1300
          L1401 1337 L1334 1398 L1164 1522
          L1002 1631 L988 1625 L846 1528
          L704 1426 L641 1377 L600 1338
          L580 1314 L548 1259 L536 1221 L532 1193
          L532 870 L536 866 L653 831 L751 810
          L848 796 L972 788 L1098 790 L1221 802
          L1342 825 L1402 841 Z"
          fill={`url(#${goldId})`}
          fillRule="evenodd"
        />

        {/* Crown */}
        <path
          d="M1495 358
          L1480 371 L1337 529 L1304 553
          L1257 572 L1234 568 L1191 549
          L1148 516 L1095 439 L1003 294
          L897 456 L853 517 L831 537
          L810 551 L756 572 L741 570
          L712 559 L673 534 L641 503
          L510 358 L509 799 L624 765
          L729 741 L832 726 L966 717
          L1101 719 L1237 733 L1307 745
          L1375 761 L1495 799 Z

          M1247 599 L1300 642 L1243 681
          L1186 639 Z

          M760 599 L818 639 L762 681
          L704 641 Z

          M1435 585 L1455 630 L1434 673
          L1412 628 Z

          M569 585 L591 627 L571 673
          L549 629 Z

          M1003 529 L1039 598 L1004 669
          L1001 668 L967 602 Z"
          fill={`url(#${goldId})`}
          fillRule="evenodd"
        />

        {/* White Face */}
        <path
          d="M1437 885
          L1357 860 L1288 844 L1176 827
          L1060 819 L949 820 L836 829 L729 846
          L625 872 L562 894 L563 1106 L569 1134
          L581 1163 L600 1191 L628 1216 L664 1235
          L722 1247 L769 1246 L816 1237 L819 1242
          L811 1277 L811 1316 L821 1357 L840 1397
          L875 1444 L910 1477 L965 1518 L985 1538
          L1000 1559 L1013 1538 L1033 1518 L1085 1479
          L1119 1448 L1147 1415 L1162 1391 L1180 1352
          L1188 1320 L1188 1274 L1180 1242 L1182 1237
          L1245 1247 L1290 1246 L1322 1239 L1349 1229
          L1370 1217 L1396 1195 L1413 1172 L1430 1135
          L1438 1092 Z"
          fill="#FFFFFF"
        />

        {/* Moustache */}
        <path
          d="M627 1102
          L645 1112 L666 1118 L694 1116 L724 1102
          L751 1077 L791 1023 L827 985 L851 969
          L876 958 L907 952 L944 959 L973 975
          L990 990 L999 1003 L1016 982 L1040 965
          L1071 954 L1099 953 L1138 965 L1172 987
          L1203 1019 L1244 1075 L1279 1106
          L1303 1116 L1329 1118 L1351 1112
          L1366 1100 L1370 1113 L1365 1128
          L1354 1145 L1330 1168 L1294 1186
          L1247 1198 L1185 1198 L1141 1190
          L1107 1180 L1064 1161 L1035 1142
          L1017 1126 L998 1101 L988 1116
          L968 1136 L949 1151 L917 1169
          L872 1186 L840 1194 L777 1200
          L721 1192 L676 1174 L641 1144
          L629 1123 Z"
          fill="#000000"
        />

        {/* Beard */}
        <path
          d="M1014 1247
          L1044 1263 L1064 1283 L1075 1300
          L1090 1338 L1094 1360 L1094 1390
          L1084 1434 L1071 1460 L1058 1478
          L1037 1497 L1019 1505 L1004 1507
          L1002 1496 L1010 1451 L1012 1420
          L1000 1353 L999 1314 L1009 1249 Z

          M997 1247 L1001 1251 L989 1294
          L986 1335 L989 1365 L1000 1408
          L1001 1433 L990 1503 L984 1507
          L971 1503 L952 1491 L923 1456
          L907 1414 L904 1365 L914 1321
          L934 1285 L963 1258 L982 1249 Z"
          fill="#FFFFFF"
        />

        {/* Snow caps resting on the Crown peaks & valleys */}
        <g fill={`url(#${snowId})`}>
          {/* Center crown peak snow */}
          <path d="M1003 266 C1038 266, 1084 358, 1134 446 C1150 474, 1138 514, 1106 508 C1084 504, 1076 476, 1054 484 C1034 491, 1030 532, 1004 532 C978 532, 974 492, 952 486 C930 480, 920 510, 896 504 C866 496, 862 464, 882 434 C926 368, 968 266, 1003 266 Z" />

          {/* Left crown peak snow */}
          <path d="M498 334 C534 328, 594 404, 650 472 C666 492, 654 528, 624 524 C600 521, 592 490, 568 498 C546 505, 540 554, 514 550 C486 546, 488 450, 488 368 C488 346, 490 335, 498 334 Z" />

          {/* Right crown peak snow */}
          <path d="M1504 334 C1514 336, 1516 350, 1516 376 C1516 456, 1514 544, 1488 548 C1462 552, 1456 506, 1434 498 C1410 490, 1400 520, 1376 522 C1346 524, 1336 490, 1354 468 C1408 402, 1468 328, 1504 334 Z" />

          {/* Left crown saddle snow drift */}
          <path d="M684 514 C724 534, 770 536, 816 512 C834 503, 848 524, 834 546 C816 574, 780 584, 744 582 C706 580, 672 560, 666 534 C662 518, 672 508, 684 514 Z" />

          {/* Right crown saddle snow drift */}
          <path d="M1186 512 C1232 536, 1278 534, 1318 514 C1330 508, 1340 518, 1336 534 C1330 560, 1296 580, 1258 582 C1222 584, 1186 574, 1168 546 C1154 524, 1168 503, 1186 512 Z" />

          {/* Frost rim resting along crown base */}
          <path d="M518 764 C688 712, 850 694, 1004 694 C1156 694, 1318 712, 1484 764 C1496 768, 1492 788, 1476 786 C1318 744, 1158 726, 1004 726 C850 726, 688 744, 526 786 C510 788, 506 768, 518 764 Z" opacity="0.92" />
        </g>
      </g>
    </svg>
  );
}

export function SnowyBrandText({ className = 'text-xl sm:text-2xl tv:text-3xl' }) {
  return (
    <span className={`relative inline-flex items-center font-black tracking-wider select-none ${className}`}>
      {/* Layered snow cap resting along the top of NARMAX */}
      <svg
        viewBox="0 0 180 28"
        fill="none"
        aria-hidden="true"
        className="pointer-events-none absolute -top-[0.22em] -left-[0.04em] w-[104%] h-[0.52em] drop-shadow-[0_1px_2px_rgba(0,0,0,0.6)]"
        preserveAspectRatio="none"
      >
        <path
          d="M2 14 C8 5, 22 4, 34 10 C42 14, 48 5, 62 6 C74 7, 82 14, 94 11 C106 8, 114 4, 128 8 C138 11, 146 5, 160 6 C170 7, 177 11, 178 15 C179 18, 173 20, 168 18 C163 16, 160 24, 155 23 C150 22, 148 15, 138 16 C128 17, 124 25, 118 23 C112 21, 110 15, 98 16 C86 17, 80 22, 74 20 C68 18, 64 14, 52 16 C40 18, 36 24, 30 22 C24 20, 22 15, 12 17 C6 18, 1 17, 2 14 Z"
          fill="#FFFFFF"
        />
        <path
          d="M6 15 C24 12, 46 13, 66 15 C92 17, 118 14, 144 16 C158 17, 170 16, 175 15"
          stroke="#CFE6FF"
          strokeWidth="1.6"
          strokeLinecap="round"
          opacity="0.85"
        />
      </svg>
      <span
        className="text-white drop-shadow-[0_1px_6px_rgba(203,228,255,0.22)]"
        style={{ color: '#ffffff' }}
      >
        NAR
      </span>
      <span
        className="text-[#e50914] drop-shadow-[0_1px_6px_rgba(229,9,20,0.25)]"
        style={{ color: '#e50914' }}
      >
        MAX
      </span>
    </span>
  );
}

export default memo(Logo);
