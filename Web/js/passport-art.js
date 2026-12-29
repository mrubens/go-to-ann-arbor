// Ink plates, shared by the paper book, the postcard and the small HUD imprint.
// Keep the defs outside the hidden book so a stamp can print while driving.
export const plates = `
<svg aria-hidden="true" height="0" width="0" style="position:absolute;overflow:hidden" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <filter id="pp-print" x="-8%" y="-8%" width="116%" height="116%" color-interpolation-filters="sRGB">
      <feTurbulence type="fractalNoise" baseFrequency=".59" numOctaves="2" seed="9" result="speck"/>
      <feDisplacementMap in="SourceGraphic" in2="speck" xChannelSelector="R" yChannelSelector="B" scale="1.35" result="edges"/>
      <feColorMatrix in="speck" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 2.65 -.39" result="fade"/>
      <feComposite in="edges" in2="fade" operator="in"/>
    </filter>
    <pattern id="pp-lines" width="4" height="4" patternUnits="userSpaceOnUse"><path d="M0 0L4 4M-1 3L1 5M3-1L5 1" stroke="currentColor" stroke-width="1.1" fill="none"/></pattern>
    <pattern id="pp-fence" width="4" height="4" patternUnits="userSpaceOnUse"><path d="M2 0V4M0 2H4" stroke="currentColor" stroke-width=".8" fill="none"/></pattern>
    <g id="pp-pine" fill="currentColor" stroke="none"><path d="M-1 0V-5L-11-4L-5-11L-9-10L-4-18L-7-17L-3-24L-5-23L0-35L5-23L3-24L7-17L4-18L9-10L5-11L11-4L1-5V0Z"/></g>
    <g id="pp-birds" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="1.6">
      <path d="M0 0Q6-2 10 3Q12-2 18-3M22 6Q26 5 29 8Q31 4 36 4M12 12Q15 12 17 14Q19 11 22 11"/>
    </g>
    <g id="pp-skyline" stroke="currentColor" stroke-linejoin="round" stroke-width="1.5" fill="none">
      <path fill="currentColor" stroke="none" d="M0 93Q6 86 13 89Q12 83 20 83Q29 70 41 83Q50 82 55 88L62 86Q63 75 73 74Q82 70 90 83L107 80Q112 79 116 88L125 85Q131 77 137 81Q149 67 158 79Q167 75 170 83L191 80Q196 73 203 74Q209 61 222 71Q230 69 235 79Q242 76 247 83Q256 73 261 80Q269 68 275 76Q292 62 301 77Q315 78 313 88L319 93Z"/>
      <g fill="var(--paper)">
        <path d="M61 90V64H96V52H114V42H145V84H150V65H171V86H201V72H214V59H239V83H249V70H276V90"/>
        <path d="M85 90V49L88 42H96V39H102V42H110L112 49V90M84 49H113M88 42H110M88 51V88M92 51V88M96 51V88M100 51V88M104 51V88M108 51V88" stroke-width="1"/>
        <path d="M135 89V35H133L134 29H136V17H138V12H140V9H142V6H149V9H151V12H153V17H155V29H157V35H155V89Z"/>
        <path d="M145.5 6V0M136 17H155M136 28H155M133 34H157M135 48H155M135 50H155M139 19V26M142 19V26M145 19V26M148 19V26M151 19V26M139 53V79M144 53V79M149 53V79M152 53V79" stroke-width="1.2"/>
        <circle cx="145.5" cy="41" r="4.9"/><path d="M145.5 37V41L148 42.5" stroke-width="1"/>
        <path d="M158 88V73H170V65H173C173 53 197 53 197 65H201V73H210V89Z"/>
        <path d="M172 65H198M169 69H201M165 74H205M166 77V88M172 77V88M178 77V88M184 77V88M190 77V88M196 77V88M202 77V88"/>
        <path d="M219 62H234M219 66H234M219 70H234M219 74H234M219 78H234M252 74H272M252 78H272M252 82H272"/>
      </g>
      <path d="M20 92H302M36 96H182M215 96H294M255 100H279M82 100H126" stroke-width="1"/>
      <path fill="currentColor" stroke="none" d="M5 92Q13 87 19 90Q23 82 31 88Q39 77 47 85Q51 82 55 88Q59 75 68 80Q79 80 81 90Q111 77 115 87Q118 70 132 79Q143 78 145 87Q151 80 160 85L168 93H4ZM189 93Q194 83 199 85Q206 77 212 84Q221 80 223 87Q231 78 239 79Q246 68 256 85Q264 81 269 87Q273 81 278 86Q292 74 298 87Q306 84 317 93Z"/>
    </g>
    <!-- Open doors -->
    <g id="pp-in-union">
      <path d="M23 54L69 35L115 54M25 57H113M31 58V84M107 58V84M24 85H114M37 89H101"/>
      <path d="M28 54L69 47L110 54M69 35V56M50 43L41 56M88 43L97 56M35 65H103M40 58V84M98 58V84M48 58V83M90 58V83" stroke-width="1.5"/>
      <path d="M43 98L52 94H86L95 98M28 98L45 86M110 98L93 86" stroke-width="1.4"/>
      <path d="M57 85H81V91H57Z" fill="url(#pp-lines)"/>
      <path d="M50 60H63L69 69L75 60H88V66H85V78H88V84H72V78H75V70L69 79L63 70V78H66V84H50V78H53V66H50Z" fill="currentColor" stroke="var(--paper)" stroke-width="1.5"/>
    </g>
    <g id="pp-in-umma">
      <path d="M69 38L55 47H83ZM26 47H112V94H26Z" fill="url(#pp-lines)"/>
      <path d="M30 51H108V90H30Z" fill="var(--paper)"/>
      <path d="M35 56H103V85H35ZM26 47L35 56M112 47L103 56M26 94L35 85M112 94L103 85"/>
      <circle cx="82" cy="65" r="5" fill="currentColor"/>
      <path d="M36 76Q49 63 68 75T102 69V84H36Z" fill="url(#pp-lines)"/>
      <path d="M36 79Q60 91 76 78Q87 72 102 78V84H36Z" fill="currentColor"/>
      <path d="M45 70V65M48 70L54 59L59 71M49 67H58M54 60V72M41 98H97" stroke-width="1.5"/>
    </g>
    <g id="pp-in-angell">
      <path d="M35 98H103M29 94H47M92 94H109M68 64L44 97M68 64L91 97M68 64V96" stroke-width="3"/>
      <path d="M55 82H81L68 89Z" fill="currentColor"/>
      <g transform="rotate(-25 68 57)">
        <path d="M26 54H44V60H26ZM44 51H67V63H44Z" fill="url(#pp-lines)"/>
        <path d="M63 49H102V65H63Z" fill="var(--paper)"/>
        <path d="M68 50V64M97 50V64M28 52V62M59 52V62M74 54H91" stroke-width="2.6"/>
        <path d="M99 47H104V67H99Z" fill="currentColor"/>
      </g>
      <circle cx="68" cy="66" r="4" fill="var(--paper)"/>
      <path d="M48 38V50M42 44H54M32 51V57M29 54H35M98 61V71M93 66H103M108 76V81M105 78H111"/>
    </g>
    <g id="pp-in-hatcher">
      <path d="M27 93H111M36 98H100M66 51H72V82L80 87V91H58V87L66 82Z" fill="currentColor"/>
      <path d="M64 44V40H74V44M45 54Q45 44 54 44H84Q93 44 93 54V59H45Z" fill="url(#pp-lines)" stroke-width="2.8"/>
      <path d="M40 51H45M93 51H98M52 60V69M85 60V66M55 63L48 73M62 63L59 69M76 63L80 69" stroke-width="1.5"/>
      <path d="M64 83Q48 77 32 81L28 70Q45 65 64 76M74 83Q90 77 106 81L110 70Q93 65 74 76" fill="var(--paper)"/>
      <path d="M32 75Q49 70 62 79M106 75Q89 70 76 79M32 85Q50 81 58 85M106 85Q88 81 80 85M35 90H52M86 90H103" stroke-width="1.6"/>
    </g>
    <g id="pp-in-shapiro">
      <path d="M25 90V43H46V91M92 91V38H113V90M21 91H117" fill="url(#pp-lines)"/>
      <path d="M37 51H101V73H37Z" fill="var(--paper)"/>
      <path d="M32 50H106M32 74H106M37 68H101M46 52V68M58 52V68M69 52V68M80 52V68M92 52V68" stroke-width="2.7"/>
      <path d="M49 62L54 57M61 64L66 59M83 62L88 57M27 96H54M84 96H111M52 79H86M55 83H82M58 87H78" stroke-width="1.4"/>
      <path d="M23 42H48M90 37H115" stroke-width="3.2"/>
    </g>
    <g id="pp-in-law">
      <path d="M30 95V68Q30 54 44 48Q56 54 56 68V95M82 95V68Q82 54 96 48Q110 54 110 68V95" fill="url(#pp-lines)"/>
      <path d="M25 95H114M36 99H102M44 95V65Q44 47 69 34Q94 47 94 65V95Z" fill="var(--paper)" stroke-width="2.8"/>
      <path d="M50 94V66Q50 50 69 41Q88 50 88 66V94M51 79H87M51 85H87M69 94V71Q69 65 60 60Q51 65 51 71M69 70Q69 65 78 60Q87 65 87 71M60 60V94M78 60V94"/>
      <circle cx="69" cy="54" r="6"/>
      <path d="M69 47L73 54L69 61L65 54Z" fill="currentColor"/>
    </g>
    <g id="pp-in-hill">
      <path d="M23 95H57M66 95H114M29 99H96" stroke-width="1.4"/>
      <path d="M37 69L95 38L100 40L47 69Z" fill="currentColor"/>
      <path d="M86 47L93 67M41 62H52V69H41" stroke-width="3"/>
      <path d="M34 67H98C104 67 110 70 110 75L102 79H34Z" fill="currentColor"/>
      <path d="M33 72H55V77H33Z" fill="var(--paper)" stroke="none"/>
      <path d="M36 72V75M40 72V75M46 72V75M50 72V75" stroke-width="1.6"/>
      <path d="M47 79H52L50 93H47ZM93 79H99L97 93H94ZM70 79H74L72 87H68ZM17 82H36V85H17ZM21 85V94M32 85V94" fill="currentColor"/>
      <path d="M38 49V39L49 36V46M38 42L49 39"/>
      <g fill="currentColor"><ellipse cx="35" cy="49" rx="3" ry="2"/><ellipse cx="46" cy="46" rx="3" ry="2"/></g>
    </g>
    <g id="pp-in-burton">
      <path d="M28 44H110M28 49H110M33 51V91M105 51V91M28 95H110M46 99H92"/>
      <path d="M65 51V43Q69 38 73 43V51M41 85Q52 80 52 66C52 44 86 44 86 66Q86 80 97 85Z" fill="url(#pp-lines)" stroke-width="2.8"/>
      <path d="M59 68Q59 57 68 56M58 73L56 77" stroke="var(--paper)" stroke-width="4"/>
      <path d="M59 68Q59 57 68 56M58 73L56 77M47 80H91"/>
      <path d="M41 85H97V88H41ZM64 88A5 5 0 0 0 74 88" fill="currentColor"/>
      <path d="M44 61Q38 66 42 73M96 62Q101 66 97 73M26 70Q21 64 26 57M112 70Q117 64 112 57"/>
    </g>
    <g id="pp-in-league">
      <path d="M23 52H115L111 57H27ZM29 58H109V94H29Z" fill="url(#pp-lines)"/>
      <path d="M41 94V63H97V94Z" fill="var(--paper)" stroke-width="3"/>
      <path d="M24 94H114V98H24ZM54 87L83 91M54 91L83 87" fill="currentColor" stroke-width="3"/>
      <path d="M55 84Q49 79 57 70Q57 77 63 77Q70 69 66 60Q78 67 74 78Q81 77 81 70Q91 81 81 86L70 85Z" fill="currentColor"/>
      <path d="M63 86Q68 80 69 77Q74 82 73 86" fill="var(--paper)" stroke="none"/>
      <path d="M57 35H81V51H57ZM60 39H78V47H60ZM40 52V44M98 52V44M37 51H43M95 51H101"/>
      <path d="M40 42L41 39M98 42L97 39" stroke-width="3"/>
    </g>
    <g id="pp-in-rackham">
      <path d="M71 42H106V81H71ZM68 39H109M69 84H109M88 85V94M76 97L88 93L100 97"/>
      <path d="M76 75V70L84 57L90 68L94 64L102 75Z" fill="url(#pp-lines)"/>
      <circle cx="96" cy="53" r="4" fill="currentColor"/>
      <path d="M57 63L67 46M57 67L67 77M57 65L66 60" stroke-dasharray="2 3" stroke-width="1.4"/>
      <path d="M24 61H50V76H24ZM50 64L57 62V72L50 70Z" fill="currentColor"/>
      <circle cx="33" cy="54" r="8" fill="var(--paper)"/><circle cx="47" cy="51" r="6" fill="var(--paper)"/>
      <path d="M32 54H34M46 51H48M29 80H47M37 80L25 97M39 80L51 97M38 80V94" stroke-width="2.7"/>
    </g>
    <g id="pp-in-museum">
      <path d="M22 94H116M33 98H103M46 61V94M84 61V94" stroke-width="1.5"/>
      <path d="M27 64C29 45 56 44 82 53L85 60C63 51 45 54 27 64Z" fill="currentColor"/>
      <path d="M29 59L24 71M33 65L30 74L35 82L32 91H39L41 79L43 72L49 59M74 56L72 73L75 85L73 91H81L80 78L83 68L86 59" stroke-width="2.8" fill="var(--paper)"/>
      <path d="M45 58Q43 72 52 75M51 56Q48 72 58 76M57 55Q53 73 64 76M63 55Q59 72 69 74M69 56Q66 65 71 69M39 61L42 68M45 78L48 89H53M85 72L89 90H94"/>
      <path d="M81 58Q78 44 91 43C102 42 104 53 102 61L98 69L89 65L87 59Z" fill="url(#pp-lines)" stroke-width="2.5"/>
      <circle cx="94" cy="54" r="2.7" fill="currentColor"/>
      <path d="M95 62Q110 81 117 57Q117 86 99 74Q92 70 90 65ZM89 65Q98 84 111 79Q94 89 86 66" fill="var(--paper)"/>
    </g>
    <g id="pp-in-ross">
      <path d="M25 50L67 34L113 49M25 50H113M33 51V94M105 50V94M22 95H116M32 99H106M43 50V90M95 50V90"/>
      <path d="M27 55H111M30 68H107M30 71H107M29 82H108M50 41L41 49M67 35V50M84 40L94 49M42 46L99 44M23 88H115" stroke-width="1.4"/>
      <path d="M67 62L65 87H73L71 62Z" fill="currentColor"/>
      <path d="M49 70Q40 61 52 57Q51 46 64 48Q72 38 79 51Q94 51 89 63Q94 74 75 72Q70 79 60 72Q52 76 49 70Z" fill="var(--paper)"/>
      <path d="M52 63Q51 58 60 58Q59 53 65 53M78 58Q82 56 84 61M56 66L69 74L80 65M69 72V57M63 60L69 65L74 60"/>
      <path d="M50 85H88L84 94H54Z" fill="url(#pp-lines)"/>
    </g>
    <g id="pp-in-liberty">
      <path d="M23 93H114M31 98H104M64 36Q59 40 64 43T64 50M77 35Q73 38 77 41T77 47" stroke-width="1.7"/>
      <path d="M47 61L53 93H85L91 61Z" fill="var(--paper)"/>
      <path d="M46 54H92L96 61H42ZM49 57H89" fill="url(#pp-lines)"/>
      <path d="M47 69H91L88 85H50Z" fill="currentColor"/>
      <path d="M68 82Q55 71 66 74Q76 77 68 82M68 82Q67 71 77 72Q77 81 68 82" fill="var(--paper)" stroke="none"/>
      <path d="M35 88Q30 76 35 66Q30 59 28 62Q26 67 35 69M34 76Q45 61 43 72Q40 77 34 76M33 82Q21 73 25 81Q27 85 34 85M101 87L108 71M104 80Q91 68 101 69Q106 72 104 80M105 82Q116 72 115 78Q114 84 105 82"/>
    </g>
    <g id="pp-in-dairy">
      <path d="M50 63L68 99L85 63Z" fill="url(#pp-lines)" stroke-width="2.8"/>
      <path d="M58 77L72 65M62 86L82 68M65 92L75 82M51 74H84" stroke-width="1.5"/>
      <path d="M47 60Q44 47 57 46Q61 34 74 40Q84 36 88 46Q97 51 91 61C99 72 85 73 82 67Q74 74 69 68Q57 75 54 67Q41 73 47 60Z" fill="var(--paper)" stroke-width="3"/>
      <path d="M51 55Q54 48 62 51M66 44Q69 42 73 45M71 52L77 51M85 54L87 57M56 61L59 59M69 62L66 60M46 85L37 90M91 84L101 89M41 76H29M96 76H108"/>
      <path d="M53 69V76Q56 80 58 76V69M81 68V79Q84 83 86 79V70" fill="var(--paper)"/>
    </g>
    <g id="pp-in-nickels">
      <path d="M26 94V57C26 32 112 32 112 57V94ZM26 57H112M41 57Q41 45 69 45T97 57M55 57Q55 51 69 51T83 57"/>
      <path d="M26 57L56 70H82L112 57M69 39V57M36 46L57 57M102 46L81 57M28 94L56 81H82L110 94M55 94L65 81M83 94L73 81M37 90H101M48 85H90M39 98H99" stroke-width="1.6"/>
      <path d="M32 60V91M44 65V86M54 70V81M84 70V81M94 65V86M106 60V91M62 81V74Q69 64 76 74V81" stroke-width="3"/>
      <path d="M69 58V63M65 64H73L71 69H67Z" fill="currentColor"/>
    </g>
    <g id="pp-in-amtrak">
      <path d="M32 98L54 86H84L106 98M44 98L58 87M80 87L94 98M46 94H92M56 90H82M31 85H107M21 56H36M102 56H117M30 56V80M108 56V80"/>
      <path d="M43 80V53Q44 39 69 39Q94 39 95 53V80L89 87H49Z" fill="var(--paper)" stroke-width="3"/>
      <path d="M50 52H88V65H50ZM43 76H95V80H43Z" fill="currentColor"/>
      <path d="M69 51V66M55 60L59 56M60 62L66 56" stroke="var(--paper)"/>
      <circle cx="69" cy="46" r="2.6" fill="currentColor"/><circle cx="54" cy="71" r="2.5"/><circle cx="84" cy="71" r="2.5"/>
      <path d="M28 62L19 65M110 62L119 65M27 71L21 75M111 71L117 75M62 83H76"/>
    </g>
    <g id="pp-in-yost">
      <path d="M34 42H60L65 63L78 72Q85 76 97 76Q108 76 110 85H34Q31 78 36 70Z" fill="url(#pp-lines)" stroke-width="2.6"/>
      <path d="M35 49H61L67 66L88 78H66L50 69L36 68Z" fill="currentColor"/>
      <path d="M54 55L62 53M56 61L65 59M59 66L68 64M63 71L73 68M69 75L78 72" stroke="var(--paper)"/>
      <path d="M37 86H54V91H37ZM80 86H96V91H80Z" fill="currentColor"/>
      <path d="M26 93Q68 99 107 93L114 89" stroke-width="3.5"/>
      <path d="M77 46H99L96 58H80ZM80 58L79 65M96 58L97 65M85 47V58M91 47V58M80 52H97M24 66H31M19 72H29M23 78H28M28 99H55" stroke-width="1.4"/>
    </g>
    <g id="pp-in-crisler">
      <path d="M32 67V42H106V67M38 68V48H101V68M49 66V55H89V66M43 69H95M45 73H93" stroke-width="2.8"/>
      <path d="M48 74L56 96H82L90 74M48 74L71 96L87 78M90 74L68 96L51 78M56 74L79 96M82 74L59 96M65 74L85 90M73 74L53 90" stroke-width="1.7"/>
      <circle cx="69" cy="53" r="17" fill="var(--paper)" stroke-width="2.8"/>
      <path d="M57 41L81 65M54 60L84 46M69 36Q63 49 52 52M69 70Q74 56 86 55M32 79L42 82M106 79L96 82M40 93L47 88M98 93L91 88"/>
    </g>
    <g id="pp-roundabout">
      <use href="#pp-pine" transform="translate(24 85) scale(.87 1.15)"/><use href="#pp-pine" transform="translate(36 85) scale(.55 .83)"/>
      <use href="#pp-pine" transform="translate(114 85) scale(.85 1.36)"/><use href="#pp-pine" transform="translate(103 85) scale(.64 1.04)"/>
      <path d="M16 86H122M41 97H94M52 101H81M17 90H27M103 92H119" stroke-width="1.35"/>
      <path d="M65 85H74V95H65Z" fill="currentColor"/>
      <path d="M31 78Q30 83 31 85C38 94 102 94 107 85V78" fill="currentColor"/>
      <ellipse cx="69" cy="78" rx="38" ry="8.7" fill="var(--paper)" stroke-width="2.7"/>
      <path d="M38 79Q54 86 99 79M68 79L44 74M68 79L94 74M68 79V85" stroke-width="1.3"/>
      <path d="M46 79V62C46 55 49 54 54 54L65 57Q69 58 69 63M93 79V62Q93 53 86 54L73 57Q69 58 69 63V79M60 74V54Q60 49 69 49Q78 49 78 54V74" stroke-width="3.2"/>
      <path d="M39 46Q54 34 75 38M81 39Q93 41 99 48M55 42L70 41" stroke-width="1.4"/>
    </g>
    <g id="pp-tennis">
      <path d="M18 90H120M17 85L61 85M87 85H122M28 78H111M24 68H114M26 68V86M112 68V86" stroke-width="2"/>
      <path d="M26 70H112V80H26Z" fill="url(#pp-fence)" stroke="none"/>
      <g transform="translate(69 68) rotate(34) translate(-69 -68)">
        <path d="M56 61Q67 72 66 85V98H72V85Q72 69 82 61M65 81H74" stroke-width="3.3" fill="var(--paper)"/>
        <ellipse cx="69" cy="49" rx="18" ry="22" fill="var(--paper)" stroke-width="3.6"/>
        <ellipse cx="69" cy="49" rx="15" ry="19" fill="url(#pp-fence)" stroke="none"/>
        <rect x="65.4" y="83" width="7.2" height="15" fill="currentColor"/>
      </g>
      <circle cx="89" cy="81" r="10.9" fill="var(--paper)" stroke-width="2.8"/><path d="M79 77Q89 83 93 71M86 91Q87 81 99 82" stroke-width="2"/>
      <path d="M29 45L48 55M33 40L54 51M40 36L58 46M47 33L59 40" stroke-width="1.6"/>
    </g>
    <g id="pp-skate">
      <path d="M24 85H42M15 90H39M23 95H54M28 100H78M84 100H109M99 94H121" stroke-width="1.4"/>
      <path d="M43 77V51L40 42L67 39L72 53L84 66Q92 69 102 69Q109 69 110 79L96 82H74L63 78L60 83H42Z" stroke-width="3" fill="var(--paper)"/>
      <path d="M44 73L59 72L76 77H106M42 48L63 46L69 60L80 69M63 52L74 48M67 58L77 54M71 63L81 59M76 68L86 64M50 57L62 63L54 64L49 61M49 82V90M57 83V90M85 82V90M93 82V89M41 91H98Q111 91 113 84" stroke-width="2.4"/>
      <path d="M32 64H14M33 70H19M35 76H23M88 42H99M93.5 36V48M102 50H111M106.5 46V55" stroke-width="1.8"/>
    </g>
    <g id="pp-kayak">
      <circle cx="50" cy="60" r="15" fill="url(#pp-lines)" stroke-width="2"/>
      <use href="#pp-birds" transform="translate(70 37) scale(.95)"/>
      <use href="#pp-pine" transform="translate(26 72) scale(.8)"/><use href="#pp-pine" transform="translate(35 71) scale(.47)"/>
      <use href="#pp-pine" transform="translate(110 72) scale(.86)"/><use href="#pp-pine" transform="translate(99 72) scale(.53)"/>
      <path d="M17 72Q32 67 40 70Q48 63 61 70Q74 66 94 71L121 72" fill="var(--paper)"/>
      <path d="M16 77H121M25 84H115M30 93H51M60 93H111M42 98H78M83 98H100M56 102H83" stroke-width="1.5"/>
      <path d="M26 79Q55 85 116 78L102 87Q83 90 43 88Z" fill="currentColor"/>
      <circle cx="69" cy="59" r="4.1" fill="currentColor"/>
      <path d="M64 81L65 69Q66 65 69 66Q73 66 74 71L75 81Z" fill="currentColor"/>
      <path d="M70 68L78 74L83 70M68 68L60 67L58 60M48 54L98 87" stroke-width="3"/><path d="M48 54L55 59M91 82L99 87" stroke-width="5.5"/>
    </g>
    <g id="pp-basket">
      <use href="#pp-pine" transform="translate(28 86) scale(.84 1.24)"/><use href="#pp-pine" transform="translate(40 86) scale(.49 .84)"/>
      <use href="#pp-pine" transform="translate(108 86) scale(.91 1.56)"/><use href="#pp-pine" transform="translate(98 86) scale(.55)"/>
      <path d="M16 87H62M76 87H122M33 93H50M80 96H98M58 98H78" stroke-width="1.7"/>
      <path d="M69 98V31L83 35L69 38" stroke-width="3" fill="currentColor"/>
      <rect x="49" y="43" width="40" height="6" fill="currentColor"/>
      <path d="M51 49Q52 67 65 73M56 49Q56 62 66 72M61 49Q60 60 67 72M66 49L68 72M87 49Q86 67 73 73M82 49Q82 62 72 72M77 49Q78 60 71 72M72 49L70 72" stroke-width="1.55"/>
      <path d="M48 69H90L85 80H53ZM54 70L58 80M61 70L63 80M76 70L75 80M83 70L80 80M52 76H86" stroke-width="2.3"/>
      <path d="M7 51L34 55M14 47L29 50" stroke-width="1.3"/><ellipse cx="41" cy="56" rx="12" ry="2" transform="rotate(9 41 56)" fill="currentColor"/>
    </g>
    <g id="pp-reeds">
      <circle cx="70" cy="55" r="16" fill="url(#pp-lines)" stroke-width="1.8"/>
      <use href="#pp-birds" transform="translate(76 39) scale(.8)"/>
      <path d="M18 71Q37 63 60 68Q48 72 60 76Q94 80 57 87Q43 90 70 99M117 70Q93 64 69 68Q59 70 70 72Q120 82 78 90Q64 93 101 100" fill="var(--paper)"/>
      <path d="M31 96Q31 68 27 53M39 97Q44 77 41 46M32 91Q23 77 15 79M37 95Q38 81 51 65M108 94Q109 74 112 57M102 95Q99 77 97 64M106 89Q113 80 124 78M103 94Q101 86 94 83" stroke-width="2.2"/>
      <path d="M27 56L24 44M41 49L40 37M97 64L95 53M112 60L114 47" stroke-width="5.4"/>
      <path d="M18 97H49M23 100H54M89 97H116M54 82H74M58 92H71M68 95H80M81 85H86" stroke-width="1.5"/>
    </g>
    <g id="pp-fetch">
      <g transform="translate(50 67) rotate(-20)" fill="currentColor" stroke="none">
        <ellipse cx="-21" cy="-9" rx="5" ry="8" transform="rotate(-16 -21 -9)"/>
        <ellipse cx="-8" cy="-19" rx="6" ry="10"/>
        <ellipse cx="8" cy="-19" rx="6" ry="10"/>
        <ellipse cx="21" cy="-9" rx="5" ry="8" transform="rotate(16 21 -9)"/>
        <path d="M-16 20C-29 15 -13 -7 0 -6C12 -7 25 15 15 20C10 23 4 17 -2 18S-12 22 -16 20Z"/>
      </g>
      <circle cx="93" cy="78" r="16" stroke-width="3"/>
      <path d="M81 67Q98 68 95 94M92 62Q100 75 109 76M73 95H117M70 98H102M87 46L89 52M101 47L99 53M114 52L108 57"/>
    </g>
    <g id="pp-catch">
      <path d="M24 53Q46 32 84 46L110 53M24 53L28 56L24 60M84 46L85 50M110 53Q117 65 112 74Q109 79 105 72M105 72L109 74"/>
      <path d="M29 48Q49 35 80 45M17 97H118M38 92H81M88 93H102M53 101H85"/>
      <g transform="rotate(-22 65 70)">
        <path d="M42 71Q67 48 93 62L100 67L92 69L98 71Q69 85 42 73L25 83Q29 71 24 60ZM52 62L61 51L76 57M55 77L66 87L72 79M80 59Q74 65 80 76" stroke-width="2.6"/>
        <circle cx="87" cy="65" r="1.6" fill="currentColor"/>
        <path d="M48 70Q58 64 72 65M61 61L58 66M67 60L65 65M72 60L70 64" stroke-width="1.3"/>
      </g>
    </g>
    <g id="pp-bike">
      <g id="pp-bike-wheels" stroke-width="2.8">
        <circle cx="42" cy="79" r="16"/><circle cx="97" cy="79" r="16"/>
        <path d="M42 79L56 57L65 79H42M65 79L86 58L56 60M97 79L83 49H92Q96 51 91 55M49 54H61M56 57L54 54M65 79L61 86H67"/>
      </g>
      <path d="M17 95H121M32 99H72M85 99H102M17 55H37M23 60H39M31 50H43"/>
      <text x="68" y="46" fill="currentColor" stroke="none" font-size="11" font-weight="900" text-anchor="middle">B2B</text>
    </g>
    <g id="pp-drops">
      <path d="M25 44H48Q63 44 64 57Q66 65 76 65H83Q94 64 98 76Q99 86 108 86H118M31 51H46Q56 51 57 60Q60 72 73 72H81Q89 72 91 80Q94 94 111 94H118" stroke-width="3"/>
      <path d="M17 58H39L45 65L50 75L66 79L78 82L87 94H18M19 68H40M32 72H46M25 79H50M44 86H76M58 90H80M32 98H74" fill="url(#pp-lines)"/>
      <path d="M94 57Q98 51 103 52M88 54Q89 47 86 44M109 79Q112 75 117 76M71 54Q77 52 78 59"/>
    </g>
    <g id="pp-hoop">
      <path d="M33 96V38H104V96M25 96H40M97 96H112M33 65H44M94 65H104M69 38V41" stroke-width="3"/>
      <circle cx="69" cy="65" r="26" stroke-width="3"/>
      <circle cx="69" cy="65" r="21"/>
      <circle cx="69" cy="65" r="24" stroke-width="4" stroke-dasharray="10 9"/>
      <use href="#pp-fetch" transform="translate(46 42) scale(.41)"/>
      <path d="M50 96H88M40 100H59M81 100H98"/>
    </g>
    <g id="pp-dirt">
      <path d="M18 93Q27 91 35 84L44 77L51 93M86 90L98 80L112 91L120 92M23 96H72M78 96H117" stroke-width="2.5"/>
      <use href="#pp-bike-wheels" transform="rotate(-14 69 65) translate(19 7) scale(.73)"/>
      <path d="M29 68L22 71M28 60L14 66M37 50L18 57M98 44L105 39M104 50L118 45"/>
    </g>
    <g id="pp-rim">
      <path d="M16 89L39 94H97L122 88V76Q69 89 16 76ZM22 78V89M30 80V91M38 81V92M46 82V94M54 83V93M84 83V93M92 82V93M100 81V92M108 80V90M116 79V89"/>
      <path d="M22 73Q39 77 62 78M75 78Q103 77 116 72M28 98H110M38 101H68"/>
      <g transform="rotate(-15 70 57)">
        <path d="M34 61L35 53L43 52L55 43H77L90 53L104 55L106 64H36Z" stroke-width="3"/>
        <path d="M47 53L57 46H65V53ZM69 46H76L86 53H69Z" fill="currentColor"/>
        <circle cx="49" cy="64" r="6" fill="var(--paper)" stroke-width="3"/>
        <circle cx="92" cy="64" r="6" fill="var(--paper)" stroke-width="3"/>
      </g>
      <path d="M15 69L28 64M24 57L36 53M34 40L42 43M103 42L111 37M110 50L121 47"/>
    </g>
    <g id="pp-library">
      <path d="M28 56L69 36L110 56H28ZM36 56V86H102V56M32 87H106M65 87V98H73V87M48 98H90" stroke-width="3"/>
      <path d="M42 61H96V81H42ZM48 62V80M52 62V80M61 67L65 79M72 66V80M77 62V80M86 65L91 79M57 64V80M30 96H44M85 92H103"/>
      <path d="M45 53L69 41L93 53Z" fill="url(#pp-lines)" stroke-width="1"/>
    </g>
    <g id="pp-novel">
      <path d="M44 53L69 36L94 53V94H44Z" stroke-width="3"/>
      <path d="M37 52L69 31L101 52M50 57H88V86H50Z"/>
      <path d="M51 70H87M54 61V69M59 62V69M65 61V69M74 59L78 69M82 61V69M59 72L55 85M69 74V85M77 73V85M81 73V85M28 97H110M26 91Q22 73 31 72M31 90Q27 85 20 84M106 94Q103 74 116 72M105 83L99 76"/>
      <circle cx="69" cy="48" r="3" fill="currentColor"/>
    </g>
    <g id="pp-pages">
      <path d="M69 54Q50 39 22 45V88Q45 82 69 95Q93 82 116 88V45Q88 39 69 54V95M28 44V38Q51 35 69 54Q88 35 110 38V44" stroke-width="2.6"/>
      <path d="M31 56Q41 53 59 61M31 64Q41 61 59 69M31 72Q40 69 53 75M79 61Q94 54 106 56M79 69Q94 62 106 64M79 77Q86 73 94 73"/>
      <path d="M97 41L96 56L101 53L105 56L106 40Z" fill="currentColor"/>
    </g>
    <g id="pp-tree-base">
      <path d="M26 96H111M43 100H64M79 100H97M35 96L29 89M38 96L40 90M99 96L104 90"/>
      <path d="M60 96Q69 91 66 74L50 59L67 70L70 49L72 70L89 56L73 75Q70 93 80 96Z" fill="currentColor" stroke-width="1.5"/>
    </g>
    <g id="pp-oak">
      <path d="M48 78Q33 84 30 74C12 75 12 57 27 57Q27 46 39 48Q47 36 56 43Q64 27 78 40Q97 35 98 49Q117 48 113 60Q129 74 109 76Q95 85 84 76Q65 86 48 78Z" fill="url(#pp-lines)" stroke-width="2.7"/>
      <path d="M34 65Q39 57 51 61M83 54Q95 49 105 61M56 48Q62 43 72 46"/>
      <use href="#pp-tree-base"/>
    </g>
    <g id="pp-elm">
      <path d="M69 82Q43 78 37 67Q25 67 29 57Q19 43 40 45Q39 34 55 40Q66 27 78 39Q90 30 96 42C121 39 115 57 106 58Q101 75 69 82Z" fill="url(#pp-lines)" stroke-width="2.7"/>
      <use href="#pp-tree-base"/>
      <path d="M70 82L48 54L40 51M70 82L97 49M69 80L57 44M69 85L81 48"/>
    </g>
    <g id="pp-maple">
      <path d="M39 73Q22 67 32 56Q31 42 45 44Q47 30 65 38Q80 27 88 40Q104 38 102 53Q118 65 104 73Q92 90 75 80Q49 86 39 73Z" fill="url(#pp-fence)" stroke-width="2.6"/>
      <use href="#pp-tree-base"/>
      <path d="M48 50L61 66M85 49L79 61M41 67L51 71"/>
    </g>
    <g id="pp-locust">
      <path d="M33 60C10 58 24 44 35 44Q45 28 60 39Q72 32 86 42Q102 32 108 48Q131 61 105 64Q96 72 79 66Q68 73 52 65Q41 72 33 60Z" fill="url(#pp-lines)" stroke-width="2.6"/>
      <path d="M70 78L39 57L35 48M71 79L95 57L99 49M68 67L57 47M70 69L85 51"/>
      <use href="#pp-tree-base"/>
    </g>
    <g id="pp-sycamore">
      <path d="M41 81Q24 77 34 62Q19 48 42 43Q47 33 59 39Q71 24 86 39Q100 34 98 49Q111 48 107 61Q123 73 101 77Q95 89 81 81Q69 87 58 78Q46 87 41 81Z" fill="url(#pp-lines)" stroke-width="2.6"/>
      <use href="#pp-tree-base"/>
      <path d="M60 95L68 74L58 49M70 77L88 46M42 57L50 60"/>
    </g>
    <g id="pp-cherry">
      <use href="#pp-tree-base"/>
      <path d="M30 80Q20 72 32 64Q31 48 47 53Q52 39 67 47Q83 33 95 53Q114 52 108 65Q125 75 105 81Q89 71 96 65Q80 80 75 60Q54 79 50 61Q44 76 30 80Z" fill="url(#pp-fence)" stroke-width="2.6"/>
      <circle cx="42" cy="82" r="2"/><circle cx="94" cy="86" r="2"/>
    </g>
    <g id="pp-pine-tree">
      <use href="#pp-pine" transform="translate(69 96) scale(1.92 1.85)"/>
      <use href="#pp-pine" transform="translate(33 96) scale(1.12 1.1)"/>
      <use href="#pp-pine" transform="translate(100 96) scale(1.26 1.19)"/>
      <path d="M19 96H117M47 100H83M88 100H99"/>
    </g>
    <g id="pp-river-ink">
      <path d="M36 89q6-4 12 0t12 0t12 0t12 0t12 0M51 96q6-4 12 0t12 0t12 0" stroke-width="1.6"/>
      <circle cx="33" cy="54" r="2.5"/><circle cx="39" cy="47" r="1.5"/>
    </g>
    <g id="pp-fish-bass">
      <use href="#pp-river-ink"/>
      <path d="M29 68Q38 56 54 56L58 48L62 52L66 46L69 51L75 45L85 54Q94 56 93 62L99 63L112 54L109 67L113 79L98 71H93L84 81L79 76Q53 85 32 73L40 70Z" fill="url(#pp-lines)"/>
      <path d="M46 59Q57 69 45 76M54 65Q74 63 95 67M53 69L64 75L62 69M54 56Q74 54 84 59"/>
      <circle cx="40" cy="64" r="2.4" fill="currentColor"/>
    </g>
    <g id="pp-fish-panfish">
      <use href="#pp-river-ink"/>
      <path d="M34 68Q40 58 50 54L57 45L60 49L66 43L69 47L75 43Q96 46 92 61L96 63L107 55Q102 67 108 79L94 72Q89 83 79 84L75 80Q53 87 35 72L40 70Z" fill="url(#pp-lines)"/>
      <path d="M48 55Q60 67 46 76M55 67Q64 65 74 73L57 72M52 54Q72 46 89 59M67 53L69 61M78 56L79 64"/>
      <circle cx="44" cy="64" r="2.6" fill="currentColor"/><circle cx="54" cy="63" r="2.8" fill="currentColor"/>
    </g>
    <g id="pp-fish-walleye">
      <use href="#pp-river-ink"/>
      <path d="M28 68Q39 57 50 57L57 46L60 50L64 45L67 51L72 47L73 57L79 51L88 53L93 62L99 63L112 54L108 68L111 79L98 71H91L82 80L77 74Q49 80 32 72L39 69Z"/>
      <path d="M50 57Q67 54 93 63L89 68Q73 63 52 64Z" fill="currentColor"/>
      <path d="M48 61Q56 66 47 74M53 68L63 71L61 67M65 61L67 67M75 62L76 67M85 64L86 68"/>
      <circle cx="41" cy="65" r="3" fill="currentColor"/>
    </g>
    <g id="pp-fish-pike">
      <use href="#pp-river-ink"/>
      <path d="M26 67L38 64Q42 57 65 58L80 59L84 51Q93 51 95 61L101 62L113 53L109 65L114 76L101 70H96L90 79L81 72Q49 76 29 71L42 69Z"/>
      <path d="M49 59Q57 64 51 73M55 68L65 75L63 70M59 63H62M69 62H73M79 63H82M86 66H90M74 68H77M65 66H67" stroke-width="2.5"/>
      <circle cx="44" cy="64" r="2" fill="currentColor"/>
    </g>
    <g id="pp-fish-catfish">
      <use href="#pp-river-ink"/>
      <path d="M31 67Q37 56 58 56L64 47L72 57Q83 57 90 62L98 63L112 54L106 67L111 79L96 71Q76 82 62 77Q37 76 31 70L42 68Z" fill="url(#pp-lines)"/>
      <path d="M48 61Q56 68 45 74M50 70L61 79L61 70M30 67Q22 65 22 75M32 71Q22 78 31 82M38 73Q32 76 36 80"/>
      <circle cx="41" cy="64" r="2.1" fill="currentColor"/>
    </g>
    <g id="pp-fish-carp">
      <use href="#pp-river-ink"/>
      <path d="M29 71L36 67Q40 55 59 52L63 44L70 49L90 56L94 63L99 64L112 55L107 68L111 80L98 71L89 76L85 82L79 77Q44 85 33 74Z"/>
      <path d="M59 52Q79 53 94 63M47 58Q55 69 47 77M39 72L30 78M53 69L65 77L63 68M57 59q5 5 10 0q5 5 10 0M63 64q5 5 10 0q5 5 10 0M69 69q5 5 10 0q5 5 10 0"/>
      <circle cx="42" cy="65" r="2.4" fill="currentColor"/>
    </g>
    <g id="pp-arcade">
      <path d="M32 94V49H42V42H96V49H106V94M27 94H111M32 55H106M43 94V65H49V94M89 94V65H95V94"/>
      <path d="M51 94V69A18 16 0 0 1 87 69V94L77 86V72A8 7 0 0 0 61 72V86Z" fill="url(#pp-lines)"/>
      <path d="M66 86V76Q69 72 72 76V86M69 53V64M56 59L62 66M82 59L76 66M54 48H84"/>
    </g>
    <g id="pp-spray">
      <g transform="rotate(13 73 68)"><path d="M60 90V58L65 52V48H77V52L82 58V90Q71 94 60 90ZM60 60H82M60 85H82M68 47V42H75V47"/>
      <path d="M69 62L62 76H70L68 83L80 70H72L74 62Z" fill="currentColor"/></g>
      <path d="M68 41L49 36M68 44L44 51M64 43H38M40 62L33 68M46 76L37 89M94 50L101 44M96 66L105 65M90 83L98 87"/>
    </g>
    <g id="pp-awning">
      <path d="M38 94V55H100V94M30 94H108M47 90V74H63V90M75 90V74H91V90M54 75V90M84 75V90M38 55V45H100V55M47 50H91"/>
      <path d="M37 55L31 65Q37 73 43 65Q49 73 55 65Q62 73 69 65Q76 73 83 65Q89 73 95 65Q101 73 107 65L101 55Z" fill="url(#pp-lines)"/>
      <path d="M47 55L43 65M57 55L55 65M69 55V65M81 55L83 65M91 55L95 65"/>
    </g>
    <g id="pp-train">
      <path d="M47 84V50Q69 37 91 50V84ZM46 82L40 87H98L92 82M51 92H87M54 88L40 97M84 88L98 97M36 52H25M33 60H20M102 57H114M105 64H120"/>
      <path d="M53 56H85V67H53ZM69 56V67M62 49H76M56 76H82" fill="url(#pp-lines)"/>
      <circle cx="55" cy="76" r="3" fill="currentColor"/><circle cx="83" cy="76" r="3" fill="currentColor"/>
    </g>
    <g id="pp-depot">
      <path d="M31 92H107M35 92V65H103V92M45 73V84H53V73ZM85 73V84H93V73ZM60 92V65Q69 52 78 65V92M63 93V71Q69 65 75 71V93"/>
      <path d="M26 65L40 51H57L69 36L81 51H98L112 65H84L69 48L54 65Z" fill="url(#pp-lines)"/>
      <path d="M89 49V42H95V49M43 84H55M83 84H95M69 70V92"/>
    </g>
    <g id="pp-union">
      <path d="M31 95H107M37 94V61H57V94M81 94V61H101V94M57 62V42H81V62M54 42H84M53 49H85M63 94V80Q69 72 75 80V94"/>
      <path d="M42 67V75M50 67V75M42 81V88M50 81V88M88 67V75M96 67V75M88 81V88M96 81V88M63 55V68M69 55V68M75 55V68" stroke-width="3.3"/>
      <path d="M60 42V37M78 42V37M37 61L42 54H56M81 54H96L101 61"/>
    </g>
    <g id="pp-gallery">
      <path d="M32 92H106M36 91V59L70 50V92M70 59H102V92M36 63L70 54M70 63H102M70 81H102M76 63V92M84 63V92M92 63V92"/>
      <path d="M40 68L65 61V90H40Z" fill="url(#pp-fence)"/><path d="M44 87L60 65M50 87L39 73M39 73L65 78" stroke-width="3"/>
    </g>
    <g id="pp-diag">
      <path d="M31 61L54 69L83 69L107 61M54 69L31 89M83 69L107 89M48 94L59 77H79L90 94M44 55H94V61H44ZM43 55L69 45L95 55M69 45V37M52 56V61M63 56V61M75 56V61M86 56V61"/>
      <path d="M63 89L65 81L69 86L73 81L75 89" stroke-width="2.8"/>
      <use href="#pp-pine" transform="translate(38 62) scale(.52)"/><use href="#pp-pine" transform="translate(100 62) scale(.52)"/>
    </g>
    <g id="pp-columns">
      <path d="M32 91H106M29 96H109M35 86H103M38 60H100V86H38ZM35 60V54H103V60ZM39 54L69 42L99 54Z" fill="url(#pp-lines)"/>
      <path d="M46 62V84M55 62V84M64 62V84M74 62V84M83 62V84M92 62V84" stroke-width="3.7"/>
    </g>
    <g id="pp-clock">
      <path d="M41 95H97M54 95V62H84V95M51 62V44H87V62ZM55 44L60 38H78L83 44M69 38V33M60 93V69M66 93V69M72 93V69M78 93V69"/>
      <circle cx="69" cy="53" r="7.3"/><path d="M69 49V53L73 55M42 55L36 50M96 55L102 50M42 63H31M96 63H107"/>
      <use href="#pp-pine" transform="translate(42 94) scale(.6)"/><use href="#pp-pine" transform="translate(96 94) scale(.6)"/>
    </g>
    <g id="pp-rackham">
      <path d="M30 92H108M36 91V62H48V52H90V62H102V91M43 52H95M52 52V48H86V52M57 48V43H81V48M48 90V57H90V90M45 95H93M63 90V78H75V90"/>
      <path d="M54 63V75M61 63V75M69 63V75M77 63V75M84 63V75" stroke-width="3.5"/>
      <path d="M36 67H48M90 67H102M42 73V85M96 73V85"/>
    </g>
    <g id="pp-trail">
      <path d="M59 88V39H65V87M48 43H81L90 49L81 55H48ZM44 60H78V72H44L35 66Z" fill="url(#pp-lines)"/>
      <path d="M36 91Q59 83 87 86Q111 91 74 96M82 45L77 49L82 53M43 63L48 66L43 69"/>
      <use href="#pp-pine" transform="translate(94 86) scale(.72)"/>
    </g>
    <g id="pp-woods">
      <use href="#pp-pine" transform="translate(43 83) scale(.85)"/><use href="#pp-pine" transform="translate(60 79) scale(1.22)"/>
      <use href="#pp-pine" transform="translate(94 82) scale(1.05)"/>
      <path d="M28 85Q48 80 68 83M80 83Q96 80 110 85M76 79Q37 90 59 95M78 79Q67 86 80 95M36 91H43M92 91H102"/>
      <use href="#pp-birds" transform="translate(69 44) scale(.54)"/>
    </g>
    <g id="pp-wing">
      <path d="M64 88Q48 91 40 75L54 79Q37 73 32 60L49 69Q32 54 32 42Q63 53 64 88Z
               M74 88Q90 91 98 75L84 79Q101 73 106 60L89 69Q106 54 106 42Q75 53 74 88Z" fill="url(#pp-lines)"/>
      <path d="M43 53Q58 70 60 82M95 53Q80 70 78 82M65 51L69 56L73 51"/>
    </g>
    <g id="pp-brush">
      <path d="M33 87Q45 87 45 79Q46 62 60 69L67 76Q64 93 33 87Z" fill="currentColor"/>
      <path d="M59 69L72 56L79 63L67 77ZM72 56L96 39Q103 37 100 44L79 63M66 63L73 70M49 94H94M81 86Q77 84 82 76Q91 85 81 86ZM44 63L36 53M56 55L53 44M43 69L31 67"/>
    </g>
    <g id="pp-roller">
      <rect x="36" y="44" width="57" height="19" rx="5" fill="url(#pp-lines)"/>
      <path d="M93 53H102V67L67 73V81M63 81H71V96H63ZM44 63V76Q48 80 50 75V66M55 63V69M44 48H83M31 94H49M83 94H96"/>
    </g>
    <g id="pp-spiral">
      <path d="M68 68C63 62 80 59 80 69C80 84 52 82 52 66C52 46 90 44 90 67C90 96 40 95 40 66C40 29 102 32 102 69Q102 89 78 96" stroke-width="4"/>
      <path d="M32 60L28 55M86 38L91 33M104 87L110 91M45 89L38 95"/>
    </g>
    <g id="pp-sail">
      <path d="M39 76H100L91 87H49Z" fill="currentColor"/>
      <path d="M67 77V37L82 42L67 47M62 48L41 71H62ZM72 49Q90 57 97 71H72Z" fill="url(#pp-lines)"/>
      <path d="M30 93q7-4 13 0t13 0t13 0t13 0t13 0t13 0"/>
      <use href="#pp-birds" transform="translate(34 48) scale(.5)"/>
    </g>
    <g id="pp-wave">
      <path d="M27 76Q42 79 56 59C69 41 92 40 99 58C80 48 64 69 84 76Q95 80 108 70
           M41 81Q53 78 61 64Q67 54 79 52M59 81Q62 78 66 71Q68 78 77 81" stroke-width="3"/>
      <path d="M32 88q7-6 14 0t14 0t14 0t14 0t14 0M50 95H87M36 63L44 58M97 69L107 61"/>
      <circle cx="49" cy="49" r="6" fill="url(#pp-lines)"/>
    </g>
    <g id="pp-flower">
      <g fill="url(#pp-lines)"><ellipse cx="69" cy="50" rx="10" ry="13"/>
        <ellipse cx="84" cy="61" rx="14" ry="10" transform="rotate(-20 84 61)"/>
        <ellipse cx="78" cy="77" rx="10" ry="14" transform="rotate(-33 78 77)"/>
        <ellipse cx="60" cy="77" rx="10" ry="14" transform="rotate(33 60 77)"/>
        <ellipse cx="54" cy="61" rx="14" ry="10" transform="rotate(20 54 61)"/></g>
      <circle cx="69" cy="65" r="8" fill="currentColor"/>
      <path d="M43 44L50 48M37 74L45 73M101 74L93 73M95 44L88 48"/>
    </g>
    <g id="pp-beam">
      <path d="M30 92H107M41 93L66 44L73 46L49 93ZM74 59L100 93H91L68 65M39 63L94 45L96 52L42 70Z" fill="url(#pp-lines)"/>
      <path d="M39 92L79 80L85 81M87 42L94 57M35 59L43 74M62 41L76 47"/>
    </g>
    <g id="pp-planes">
      <path d="M33 92H107M38 82L55 43L76 59L95 45L102 84L63 93Z" fill="url(#pp-lines)"/>
      <path d="M39 82L77 57L64 93L55 43M76 59L102 84M63 93L95 45" stroke-width="2.6"/>
    </g>
    <g id="pp-stack">
      <path d="M38 91H99M41 89V81H95V89M44 79H96Q90 74 96 68H44ZM43 67H88V57H43Q50 62 43 67Z" fill="url(#pp-lines)"/>
      <path d="M48 56L46 46L90 37Q85 43 92 47ZM52 50L84 43M54 73H87M51 62H83M58 68V77L62 74L66 77V68"/>
    </g>
    <g id="pp-fountain">
      <path d="M36 80H102Q99 91 69 91T36 80M40 94H98M54 75H84L77 68H61ZM66 68V56L59 50L65 52L70 44L77 47L74 64L78 67"/>
      <path d="M38 75C31 44 58 43 58 65M100 75C107 44 80 43 80 65M49 74Q43 66 54 67M89 74Q95 66 84 67"/>
      <circle cx="70" cy="41" r="3" fill="currentColor"/>
    </g>
    <g id="pp-flame">
      <path d="M54 81C31 63 57 53 58 44Q64 50 61 58C73 54 75 40 69 34C95 46 79 57 84 64L91 52Q104 73 81 81Z" fill="url(#pp-lines)"/>
      <path d="M62 81Q53 72 67 62Q62 71 75 56Q86 77 73 81ZM52 85H86V93H52ZM44 94H94"/>
    </g>
    <g id="pp-orbit">
      <ellipse cx="69" cy="66" rx="38" ry="13" transform="rotate(31 69 66)"/>
      <ellipse cx="69" cy="66" rx="38" ry="13" transform="rotate(-31 69 66)"/>
      <ellipse cx="69" cy="66" rx="13" ry="30"/>
      <circle cx="69" cy="66" r="6" fill="currentColor"/>
      <circle cx="90" cy="45" r="3" fill="currentColor"/><circle cx="46" cy="64" r="3" fill="currentColor"/>
    </g>
    <g id="pp-comet">
      <path d="M85 38L90 50L104 50L94 59L98 73L85 65L72 73L76 59L66 50H80Z" fill="url(#pp-lines)"/>
      <path d="M63 57L37 83M72 60L44 89M71 70L47 94M87 73L73 87M99 82H109M104 77V87M43 52H57M50 45V59"/>
    </g>
    <g id="pp-paw">
      <path d="M69 64C60 64 59 71 51 78C39 91 54 98 63 92Q69 88 75 92C90 99 96 87 86 77C79 70 78 64 69 64Z" fill="url(#pp-lines)"/>
      <g fill="currentColor">
        <ellipse cx="43" cy="63" rx="5" ry="9" transform="rotate(-22 43 63)"/>
        <ellipse cx="59" cy="51" rx="6" ry="10"/><ellipse cx="79" cy="51" rx="6" ry="10"/>
        <ellipse cx="95" cy="63" rx="5" ry="9" transform="rotate(22 95 63)"/>
      </g>
    </g>
    <g id="pp-one-cube">
      <path d="M0 -13L14 -6V8L0 15L-14 8V-6ZM0 15V1L-14-6M0 1L14-6M0 14L-14 8V-6L0 1Z" fill="url(#pp-lines)"/>
    </g>
    <g id="pp-cubes">
      <use href="#pp-one-cube" transform="translate(47 76) rotate(-12)"/>
      <use href="#pp-one-cube" transform="translate(68 52) rotate(18)"/>
      <use href="#pp-one-cube" transform="translate(88 75) rotate(9)"/>
      <path d="M29 94H107"/>
    </g>
    <g id="pp-gift">
      <path d="M42 62H96V92H42ZM38 54H100V63H38ZM63 54H75V92H63Z" fill="url(#pp-lines)"/>
      <path d="M68 54Q43 53 51 42Q57 34 68 54Q78 35 86 42Q96 53 68 54Z" stroke-width="2.8"/>
      <path d="M29 72H35M32 69V75M104 45H110M107 42V48M102 84H110M106 80V88"/>
    </g>
    <g id="pp-tag">
      <g transform="rotate(35 69 69)">
        <path d="M47 87V52L60 41H78L91 52V91H47Z" fill="url(#pp-lines)"/>
        <circle cx="69" cy="50" r="3"/><path d="M69 48Q61 38 65 31M69 48Q75 37 74 30"/>
        <use href="#pp-pine" transform="translate(69 86) scale(.78)"/>
      </g>
      <path d="M34 53H43M38 48V57M94 85H105M99 80V90"/>
    </g>
    <g id="pp-bow">
      <path d="M65 63L43 46Q30 40 30 61T45 79L65 69M73 63L95 46Q108 40 108 61T93 79L73 69" fill="url(#pp-lines)"/>
      <path d="M66 68Q66 82 47 89L60 87L65 95L69 77L79 95L82 87L96 90L73 68M64 64Q42 54 36 64M74 64Q96 54 102 64"/>
      <rect x="63" y="58" width="12" height="14" rx="4" fill="currentColor"/>
    </g>
    <g id="pp-produce">
      <path d="M34 65H104L95 92H43ZM32 60H106V67H32ZM39 76H99M42 84H96" fill="url(#pp-lines)"/>
      <path d="M50 69L55 90M88 69L83 90M69 69V90M46 59Q34 44 54 48Q65 43 65 59M53 49Q52 40 46 38M70 60Q71 44 84 50Q103 45 94 60M85 50L83 42Q90 39 96 44L85 50M63 44L57 36M66 43L67 35M70 46L76 39"/>
    </g>
    <g id="pp-pennant">
      <path d="M43 94V40L103 57L43 74Z" fill="url(#pp-lines)"/>
      <circle cx="43" cy="38" r="3" fill="currentColor"/>
      <path d="M53 63V51L60 58L67 51V63" stroke-width="3.1"/>
      <g transform="translate(80 82) rotate(-24)"><path d="M-21 0Q0-23 21 0Q0 23-21 0Z"/><path d="M-8 0H8M0-3V3M-5-3V3M5-3V3M-13-6V6M13-6V6"/></g>
    </g>
    <g id="pp-crow">
      <path d="M31 46Q47 39 69 61Q81 48 109 47L101 52L105 54L90 58L96 61L78 65L76 71L84 81L66 78L67 69L56 64L47 65L51 60L41 55H48Z" fill="currentColor"/>
      <path d="M34 91H104M40 90V84H57V90M59 90V82L69 76L80 83V90M82 90V84H98V90"/>
      <use href="#pp-birds" transform="translate(59 37) scale(.68)"/>
      <use href="#pp-birds" transform="translate(29 71) scale(.5)"/>
    </g>
    <g id="pp-sunset">
      <path d="M29 74H109M34 81H104M52 88H86M49 73A20 20 0 0 1 89 73Z" fill="url(#pp-lines)"/>
      <path d="M69 45V36M42 61L33 57M51 50L45 43M96 61L105 57M87 50L93 43"/>
    </g>
    <g id="pp-field-branch">
      <path d="M23 94Q67 88 107 92M40 92L25 86M83 91L107 85" stroke-width="2.6"/>
      <path d="M94 88Q98 78 112 79Q107 87 94 88M33 89Q30 80 20 80Q24 88 33 89Z" fill="currentColor" stroke="none"/>
    </g>
    <g id="pp-bird-pigeon">
      <path d="M27 93H110M38 98H70M77 97H92M65 77L64 91L71 93M76 77L76 91L84 92"/>
      <path fill="url(#pp-lines)" d="M21 76L43 63C53 58 65 55 70 44Q74 33 85 36Q94 37 95 46L104 51L94 52C94 65 104 70 89 78Q75 85 55 76L24 83Z"/>
      <path d="M40 73C50 54 77 48 81 62Q76 77 40 73Z" fill="var(--paper)"/>
      <path d="M49 63L56 73M56 59L63 72M74 46Q82 55 92 53" stroke-width="3.4"/>
      <path d="M65 61L74 60M67 66L72 65M70 70L75 68" stroke-width="1.3"/>
      <circle cx="86" cy="44" r="2.1" fill="currentColor"/>
    </g>
    <g id="pp-bird-sparrow">
      <use href="#pp-field-branch"/>
      <path d="M64 77L60 90M75 78L72 90M60 90L66 91M71 90L78 91"/>
      <path d="M43 63L27 66L20 63L35 72L49 71C66 85 94 87 95 57L106 52L94 48C89 37 75 39 68 49Q55 54 43 63Z"/>
      <path d="M68 50L78 44L91 48L96 54L87 51L79 55ZM94 53L92 66L86 61L83 57L90 57ZM32 66Q62 46 79 61Q72 72 32 69Z" fill="currentColor"/>
      <path d="M62 56L70 65M48 63L61 61M56 67L67 65" stroke="var(--paper)"/>
      <circle cx="87" cy="49" r="1.6" fill="var(--paper)" stroke="none"/>
    </g>
    <g id="pp-bird-robin">
      <path d="M19 94Q48 92 82 95H116M30 93L24 85M31 93V89M60 78L56 92L64 93M74 79L78 92L85 94"/>
      <path d="M21 66L44 60C54 55 69 50 72 43Q83 32 94 45L105 46L97 50C95 57 96 66 87 75C75 85 55 80 46 70L22 72Z" fill="url(#pp-lines)"/>
      <path d="M23 67L47 61Q74 43 77 59Q75 67 46 69L22 72ZM68 48Q77 29 92 42L96 50Q80 57 68 48Z" fill="currentColor"/>
      <path d="M55 62L70 57M48 66L66 63M84 42Q88 40 89 44M84 46L88 47" stroke="var(--paper)" stroke-width="1.45"/>
      <path d="M88 94Q95 85 98 90T107 84" stroke-width="2.4"/>
    </g>
    <g id="pp-bird-cardinal">
      <use href="#pp-field-branch"/>
      <path d="M67 79L60 91H67M75 77L72 90H79"/>
      <path fill="url(#pp-lines)" d="M25 85L50 66Q55 54 68 48L64 34L78 39L73 32Q91 34 94 46L104 52L94 57C94 75 78 89 54 76L32 88Z"/>
      <path fill="currentColor" d="M76 45L88 42L94 49L91 57L82 64L80 53Z"/>
      <circle cx="85" cy="48" r="2" stroke="none" fill="var(--paper)"/>
      <path d="M77 61Q76 47 56 57L39 78Q75 68 77 61Z" fill="var(--paper)"/>
      <path d="M49 71L66 61M60 68L71 60M92 48L92 56"/>
    </g>
    <g id="pp-bird-crow">
      <path fill="currentColor" d="M105 54L92 53Q89 49 82 51L74 56Q63 43 39 39L33 36L36 42L25 41L34 46L22 45L33 51L25 51L38 59Q48 63 54 64L42 70L22 72L27 84L48 75Q61 76 67 71Q79 74 85 81L99 84L114 94L109 85L120 89L110 79L119 82L105 72L115 74Q97 61 82 62L91 58L106 58Z"/>
      <path stroke="var(--paper)" stroke-width="1.7" d="M35 46L60 56M38 51L58 60M69 62Q92 65 109 81M73 66L96 76M32 78L47 72"/>
      <circle cx="88" cy="54" r="1.5" stroke="none" fill="var(--paper)"/>
      <path d="M39 92q6-6 10-3q3-6 10-6M91 39q5 0 7 4q4-4 10-3"/>
    </g>
    <g id="pp-bird-jay">
      <path d="M38 99Q64 82 113 80M62 78L61 89L66 88M75 75L74 86L79 85"/>
      <path d="M21 83L48 65Q54 52 69 49L59 36L70 40L68 35Q89 37 93 47L111 51L94 53Q89 80 69 79L49 74L26 90Z"/>
      <path fill="currentColor" d="M60 36L70 40L68 35Q87 36 91 45Q83 40 70 48ZM69 48Q73 67 92 58Q88 66 81 66L74 63L69 55ZM77 49L92 47L95 51L86 52L83 56L82 51Z"/>
      <path fill="url(#pp-lines)" d="M41 73Q54 47 72 58L77 66Q66 74 41 73Z"/>
      <path d="M55 57L64 71M46 66L52 74M39 72L45 80M30 77L36 84" stroke-width="3"/>
      <circle cx="86" cy="49" r="1.25" fill="var(--paper)" stroke="none"/>
    </g>
    <g id="pp-field-ripple" stroke-width="1.7">
      <path d="M21 84H114M39 89H79M72 94H100M30 94H51M96 89H120"/>
    </g>
    <g id="pp-bird-goose" transform="translate(4 12) scale(.93 .86)">
      <use href="#pp-field-ripple"/>
      <path d="M27 62Q40 70 55 65Q73 58 87 64L93 70Q111 77 88 83H49Q31 82 27 62Z" fill="url(#pp-lines)"/>
      <path fill="currentColor" d="M76 65Q91 66 83 49Q80 35 94 34Q103 34 103 41L115 46L114 49L100 47Q90 47 96 58C99 65 108 76 98 79Q92 66 76 65ZM26 62L40 66L45 71L32 70Z"/>
      <path stroke="var(--paper)" d="M86 43Q89 51 97 45L89 44Z" fill="var(--paper)"/>
      <circle cx="97.5" cy="40" r="1.4" stroke="none" fill="var(--paper)"/>
      <path d="M35 68Q78 57 80 74Q69 79 43 73ZM56 69L60 71L63 68L66 70M34 78H20"/>
    </g>
    <g id="pp-bird-mallard">
      <use href="#pp-field-ripple"/>
      <path d="M25 58L38 65Q49 61 75 62L79 54Q89 46 99 55Q93 62 103 66C113 72 104 81 86 84H53Q36 84 25 58Z"/>
      <path d="M76 55C70 34 96 31 100 46L98 53L93 58Z" fill="currentColor"/>
      <path d="M100 46L116 51Q112 56 98 52M77 59L94 62L95 78Q76 77 77 59Z" fill="url(#pp-lines)"/>
      <path d="M33 65Q48 55 73 64Q81 74 64 76L39 71M38 64Q28 50 37 54Q43 56 38 61"/>
      <path d="M41 68L57 70L63 66L47 64Z" fill="currentColor"/>
      <circle cx="92" cy="45" r="1.8" fill="var(--paper)" stroke="none"/>
    </g>
    <g id="pp-bird-heron">
      <path d="M20 94H92M38 99H61M77 98H102M58 71L61 81L60 94M65 70L78 81L74 94M58 92H64"/>
      <path d="M25 79Q37 55 65 55Q75 55 80 58C77 51 72 46 80 39Q88 32 96 39L116 43L95 45C79 44 93 55 89 66Q88 72 79 75L81 78L72 73Q45 72 25 79Z"/>
      <path d="M30 72Q48 50 69 60Q78 65 61 70ZM69 41Q81 33 92 38L83 39L68 45L75 40Z" fill="url(#pp-lines)"/>
      <path d="M84 46Q84 59 85 64L81 71L78 65M33 69L27 69M39 64L32 63M20 94L18 81M21 94L27 87" stroke-width="1.5"/>
      <circle cx="91" cy="40.5" r="1.6" fill="currentColor" stroke="none"/>
    </g>
    <g id="pp-bird-woodduck">
      <use href="#pp-field-ripple"/>
      <path d="M23 57Q38 61 53 61L76 59L83 53Q89 49 97 56L99 62C113 71 102 82 87 83H48Q33 79 23 57Z"/>
      <path fill="currentColor" d="M64 57Q77 33 94 38Q104 39 104 49L96 56L89 54L84 58L81 54ZM28 58Q55 56 69 63Q70 75 39 70Z"/>
      <path stroke="var(--paper)" d="M72 49Q82 40 100 42M69 54L89 47L97 47M84 51Q94 50 92 57M40 66Q64 73 65 62"/>
      <circle cx="94" cy="46" r="2.5" fill="currentColor" stroke="var(--paper)" stroke-width="1.6"/>
      <path d="M102 47L114 53L104 54L98 51M81 62L99 59Q109 70 90 79L85 73Z" fill="url(#pp-lines)"/>
      <path d="M76 61L81 75M70 66L73 75M43 75Q63 81 68 73"/>
    </g>
    <g id="pp-bird-kingfisher">
      <path fill="url(#pp-lines)" d="M38 97L44 85L90 83L103 92L54 91Z"/>
      <path d="M22 83L49 66L62 53L49 57L55 49L49 48L57 44L52 40L63 40L61 34L71 38L76 32L82 37L88 34L95 46L119 50L91 52L87 59Q94 75 77 79L54 78L30 89Z"/>
      <path d="M49 57L55 49L49 48L57 44L52 40L63 40L61 34L71 38L76 32L82 37L88 34L95 46L119 50L87 50L75 54L63 51ZM24 83L64 55L77 63L88 61L88 64L78 68L68 64L54 72L30 87Z" fill="currentColor"/>
      <path d="M61 76L62 83M72 79L71 83M28 96L34 94M79 99H111"/>
      <circle cx="86" cy="45" r="1.7" fill="var(--paper)" stroke="none"/>
      <path d="M47 73L53 71M55 67L59 66M60 63L64 62" stroke="var(--paper)"/>
    </g>
    <g id="pp-bird-redwing">
      <path d="M45 99Q45 85 34 50M30 45L32 54M94 99Q96 83 105 70M104 72L108 63" stroke-width="2.7"/>
      <path d="M43 96L24 75M45 91L51 80M94 98L90 84M82 99Q79 87 72 69L68 47M96 95L112 89"/>
      <path d="M67 69L76 80M62 69L71 81"/>
      <path fill="currentColor" d="M35 90L54 59Q58 52 67 50C79 35 85 33 94 41L106 40L95 45Q89 48 89 59Q86 71 64 71L44 95Z"/>
      <path d="M55 61Q64 46 77 53Q80 60 69 61L61 60L57 66" stroke-width="2.8" stroke="var(--paper)" fill="url(#pp-lines)"/>
      <circle cx="87" cy="42" r="1.4" fill="var(--paper)" stroke="none"/>
    </g>
    <g id="pp-bird-hawk" transform="translate(9 16) scale(.86 .83)">
      <path d="M16 44L30 47L20 39L35 45L28 37L43 46Q57 46 62 56L64 54Q65 44 74 48L79 53L73 52L74 58Q90 43 96 46L110 35L106 44L119 39L112 47L125 44L116 53L123 53L116 57L117 61Q99 70 78 68L76 73L86 89Q69 99 50 88L63 74L61 67Q45 71 21 60L24 56L16 51L25 52Z"/>
      <path d="M36 46L49 54L61 60L56 63L37 54ZM105 45L94 57L78 63L92 52ZM63 74L76 72L82 84Q71 88 56 84Z" fill="currentColor"/>
      <path d="M29 54L35 56M34 61L39 57M43 63L47 59M52 65L55 62M88 63L93 66M98 60L103 63M105 56L110 59M63 65L68 69L72 64M66 61L70 63M68 90V84" stroke-width="1.7"/>
      <path d="M63 80L61 84M69 79V85M74 79L76 84" stroke="var(--paper)" stroke-width="1.5"/>
    </g>
    <g id="pp-bird-downy">
      <path d="M92 33L88 63L93 96M88 56Q99 43 113 40L112 48L100 58L106 96H93" fill="url(#pp-lines)"/>
      <path d="M51 99Q57 88 51 78Q44 68 59 52L58 43L53 40Q63 33 74 39L79 43L89 47L79 50Q76 56 80 68Q77 80 66 82L60 99Z"/>
      <path d="M53 40Q66 33 74 39H58ZM59 44L78 43L73 47L63 48L60 52L71 56L59 68Q54 74 56 81L52 76Q45 68 59 52ZM62 57Q74 53 72 64L52 94Q54 62 62 57Z" fill="currentColor"/>
      <path d="M59 64L62 63M63 60L65 60M60 71L62 70M64 66L67 65M56 77L58 76M71 45H72" stroke="var(--paper)" stroke-width="2.5"/>
      <path d="M74 75L86 69L88 63M74 78L88 77L91 74M86 39L83 36M98 37L101 34"/>
    </g>
    <g id="pp-bird-goldfinch">
      <path d="M40 98Q61 83 86 86M60 89L49 83M76 88L91 98M86 86L104 62M70 86L68 77M78 75L77 86"/>
      <path d="M29 86L48 64L73 48Q88 35 97 47L105 51L97 56Q96 78 72 79Q59 79 55 74L36 88Z"/>
      <path d="M30 85L56 61Q72 55 77 61Q84 67 52 73L35 87ZM78 45Q87 35 97 47L90 50L86 45Z" fill="currentColor"/>
      <path d="M60 61L65 68M52 67L56 72M37 81L41 82M62 68L73 65" stroke="var(--paper)"/>
      <circle cx="88" cy="51" r="2" fill="currentColor" stroke="none"/>
      <path d="M93 79Q98 67 109 73M92 86Q107 78 109 87M101 66L106 54M98 56L101 62M113 60L108 64"/>
    </g>
    <g id="pp-bird-oriole" transform="translate(3 6) scale(.94 .93)">
      <path d="M21 67L44 99M40 94Q69 89 103 84M59 91L64 79M71 88L76 77M97 85L110 74"/>
      <path d="M34 84L51 64L67 49Q71 38 83 39Q90 39 94 46L112 48L94 51C91 77 75 86 56 75L38 92Z" fill="url(#pp-lines)"/>
      <path d="M68 51Q70 35 86 40Q94 43 94 51L88 63L84 57ZM48 64L54 72L36 89L29 86ZM43 74Q57 49 78 57Q80 69 43 74Z" fill="currentColor"/>
      <path d="M58 58L65 69M49 70L57 67M53 65L56 65" stroke="var(--paper)" stroke-width="2.8"/>
      <circle cx="86" cy="46" r="1.65" stroke="none" fill="var(--paper)"/>
      <path d="M29 80Q15 78 20 62Q29 67 29 80M98 84Q113 83 117 89Q102 93 98 84Z" fill="currentColor" stroke="none"/>
    </g>
    <g id="pp-bird-warbler">
      <path d="M18 91Q62 97 104 75M51 91L45 81M88 82L109 88M63 88L65 78M71 85L76 76"/>
      <path d="M25 57L51 60C65 59 73 40 85 40Q94 40 97 47L111 45L98 51C94 54 95 69 80 76Q68 83 52 71L24 62Z"/>
      <path d="M38 63C55 57 68 51 73 56Q71 67 54 68Z" fill="url(#pp-lines)"/>
      <path d="M24 59L47 63M55 64L62 62M87 57L83 64M90 60L88 66M80 57L76 63M78 67L73 71M71 69L68 72" stroke-width="1.6"/>
      <circle cx="89" cy="47" r="2.1" fill="currentColor"/>
      <path d="M94 79Q90 74 101 64Q102 75 94 79M101 74Q109 65 119 70Q114 78 101 74M37 92Q19 86 23 77Q35 79 37 92" fill="currentColor" stroke="none"/>
    </g>
    <g id="pp-bird-chickadee">
      <use href="#pp-field-branch"/>
      <path d="M67 89L69 79M80 89L78 79"/>
      <path d="M24 56L52 61Q64 44 75 46Q94 35 99 51L108 54L98 57Q99 80 77 81Q58 84 49 68L24 64Z"/>
      <path d="M69 50Q70 41 84 41Q96 41 99 52L89 50L77 49ZM79 58Q89 59 98 55L95 65L87 67ZM24 56L53 61L51 66L24 63" fill="currentColor"/>
      <circle cx="91" cy="47.5" r="1.7" fill="var(--paper)" stroke="none"/>
      <path d="M37 63Q54 55 69 55Q84 57 73 65Q63 71 37 63Z" fill="url(#pp-lines)"/>
      <path d="M55 65L68 61M75 51L80 52" stroke-width="1.4"/>
    </g>
  </defs>
</svg>`;

export const skyline = `
<svg aria-hidden="true" class="pp-sky" viewBox="0 0 324 108">
  <circle cx="191" cy="61" r="39" fill="var(--sun)"/>
  <use href="#pp-skyline" transform="translate(1 4)"/><use href="#pp-birds" transform="translate(36 40) scale(1.1)"/>
</svg>`;

export const postcard = `
<div class="pp-card" hidden>
  <div class="pp-art">
    <svg viewBox="0 0 540 228" aria-hidden="true">
      <circle cx="312" cy="121" r="89" fill="var(--sun)"/>
      <path d="M0 120H129M169 101H266M280 131H430M394 74H540M93 82H162M360 105H520M340 102H454" stroke="var(--paper)" stroke-width="3"/>
      <use href="#pp-birds" transform="translate(95 101) scale(1.5)"/>
      <use href="#pp-skyline" transform="translate(90 42) scale(1.33)"/>
      <path d="M0 165H540V228H0Z" fill="var(--water)"/>
      <g fill="none" stroke="var(--paper)" stroke-width="2">
        <path d="M73 168H388M110 175H274M281 175H366M291 181H338M238 189H317M264 194H362M284 204H321M239 208H282M306 213H397M108 190H213M58 201H147M123 212H169M391 172H429M358 182H475M145 184H191"/>
      </g>
      <g fill="currentColor">
        <path d="M0 148L113 158L163 169L86 170L0 182ZM540 136L391 165L416 167L376 174L477 175L540 180ZM0 228V188L88 203L171 215L262 228ZM540 228V178L503 191L458 194L411 216L338 228Z"/>
        <use href="#pp-pine" transform="translate(29 169) scale(3.9 4.4)"/><use href="#pp-pine" transform="translate(71 166) scale(2.25 2.72)"/><use href="#pp-pine" transform="translate(105 163) scale(1.7)"/>
        <use href="#pp-pine" transform="translate(509 169) scale(4.1 5.25)"/><use href="#pp-pine" transform="translate(465 167) scale(2.08 3.3)"/><use href="#pp-pine" transform="translate(439 163) scale(1.66 2.35)"/>
        <path d="M167 193Q198 198 249 193L235 200H181ZM203 195L204 182Q207 177 211 182L216 194Z"/>
        <circle cx="207" cy="176" r="3.7"/>
        <path d="M183 177L234 202M210 182L219 186L222 184M203 183L199 184L197 179" stroke="currentColor" stroke-width="2.4"/>
      </g>
    </svg>
    <div class="pp-hello">Greetings from<br><b>Ann Arbor</b></div>
  </div>
  <div class="pp-verse">
    <div class="pp-edition"></div>
    <strong id="pp-line"></strong>
    <div id="pp-memory"></div>
  </div>
  <div id="pp-seals" aria-label="Stamps in order of discovery"></div>
</div>`;

const borders=[
  'M69 7A60 60 0 1 1 69 127A60 60 0 1 1 69 7Z',
  'M23 10H115Q115 21 129 21V111Q115 111 115 123H23Q23 111 9 111V21Q23 21 23 10Z',
  'M10 116V56C10 23 40 7 69 7S128 23 128 56V116Q128 123 120 123H18Q10 123 10 116Z',
  'M69 8C108 8 132 33 132 67S108 126 69 126S6 101 6 67S30 8 69 8Z',
  'M31 9H107L128 31V102L107 124H31L10 102V31Z',
  'M69 7L114 13L119 20L129 23V96L116 114L69 127L22 114L9 96V23L19 20L24 13Z'
];
const titlePaths=[
  'M23 72A46 46 0 0 1 115 72','M23 32H115',
  'M22 55Q69 0 116 55','M22 72A47 46 0 0 1 116 72',
  'M23 28H115','M12 38Q69 17 126 38'
];

function vec(parent,tag,props,copy){
  const v=document.createElementNS('http://www.w3.org/2000/svg',tag);
  for(const [key,val] of Object.entries(props))v.setAttribute(key,String(val));
  if(copy!==undefined)v.textContent=copy;
  parent.append(v);
  return v;
}
export const number=i=>String(i+1).padStart(2,'0');
const shortDay = (mark) => mark.earlier ? 'EARLIER' : new Date(mark.day+'T12:00Z')
  .toLocaleDateString('en-GB',{timeZone:'UTC',day:'2-digit',month:'short',year:'2-digit'}).toUpperCase();

// Each edition uses six different dies. IDs are unique between the page,
// postcard and imprint so one textPath can never read another's curve.
export function printStamp(parent, item, position, mark, revealed, surface='book') {
  const i = position % 6, earned = !!mark, shown = earned || revealed;
  const id = 'pp-type-'+surface+'-'+position;
  const inks = ['red','pine','blueink','lake','ochre','plum'];
  parent.classList.toggle('pp-earned',earned);
  parent.style.setProperty('--place','var(--'+inks[i]+')');
  parent.style.setProperty('--turn',(earned?[-7,5,-4,6,-6,4][i]:0)+'deg');
  const svg=vec(parent,'svg',{viewBox:'0 0 138 134',class:'pp-print','aria-hidden':'true'});
  const ink=vec(svg,'g',{class:'pp-ink'});
  const outline=vec(ink,'g',{fill:'none',stroke:'currentColor','stroke-linecap':'round','stroke-linejoin':'round','stroke-width':earned?3.1:1.5});
  if(!earned){outline.setAttribute('opacity','.65');outline.setAttribute('stroke-dasharray','3 4')}
  vec(outline,'path',{d:borders[i]});
  if(earned){
    vec(outline,'path',{d:borders[i],transform:'translate(69 67) scale(.93) translate(-69 -67)','stroke-width':1.25});
  }
  const scaled=vec(ink,'g',{class:earned?'pp-mark':'pp-ghost',fill:'none',stroke:'currentColor','stroke-width':2,'stroke-linecap':'round','stroke-linejoin':'round',transform:'translate(69 68) scale(.90) translate(-69 -68)'});
  vec(scaled,'use',{href:'#pp-'+item.icon});
  if(shown){
    vec(ink,'path',{id,d:titlePaths[i],fill:'none',stroke:'none'});
    const title = (item.label || item.name).toUpperCase();
    const width = [124,91,96,125,92,105][i];
    const size = Math.max(8,Math.min(14,width / (title.length*.73)));
    const text = vec(ink,'text',{class:'pp-letter','font-size':size,'text-anchor':'middle'});
    const path = vec(text,'textPath',{href:'#'+id,startOffset:'50%'},title);
    if (title.length>7) {
      path.setAttribute('textLength',Math.min(width,title.length * (size*.73+.6)));
      path.setAttribute('lengthAdjust','spacingAndGlyphs');
      text.style.letterSpacing='.3px';
    }
  }else{
    vec(ink,'path',{fill:'none',stroke:'currentColor',d:'M44 25H55M83 25H94','stroke-width':1.1});
    vec(ink,'text',{x:69,y:29,'text-anchor':'middle',class:'pp-number'},number(position));
  }
  if(earned){
    vec(ink,'text',{x:69,y:111,'text-anchor':'middle',class:'pp-date','textLength':60,'lengthAdjust':'spacingAndGlyphs'},shortDay(mark));
  }else{
    vec(ink,'path',{d:'M48 108H62M76 108H90M69 104L70.3 106.7L73 108L70.3 109.3L69 112L67.7 109.3L65 108L67.7 106.7Z',fill:'currentColor',stroke:'currentColor','stroke-width':1.1});
  }
}
