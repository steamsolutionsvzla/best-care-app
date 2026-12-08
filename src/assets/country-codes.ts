export interface CountryCode {
    name: string;
    flag: string;
    code: string;
    dialCode: string;
    pattern?: string;
}

export const countryCodes: CountryCode[] = [
    { name: "United States", flag: "🇺🇸", code: "US", dialCode: "+1" },
    { name: "Canada", flag: "🇨🇦", code: "CA", dialCode: "+1" },
    { name: "Mexico", flag: "🇲🇽", code: "MX", dialCode: "+52" },
    { name: "United Kingdom", flag: "🇬🇧", code: "GB", dialCode: "+44" },
    { name: "Spain", flag: "🇪🇸", code: "ES", dialCode: "+34" },
    { name: "France", flag: "🇫🇷", code: "FR", dialCode: "+33" },
    { name: "Germany", flag: "🇩🇪", code: "DE", dialCode: "+49" },
    { name: "Italy", flag: "🇮🇹", code: "IT", dialCode: "+39" },
    { name: "Argentina", flag: "🇦🇷", code: "AR", dialCode: "+54" },
    { name: "Brazil", flag: "🇧🇷", code: "BR", dialCode: "+55" },
    { name: "Colombia", flag: "🇨🇴", code: "CO", dialCode: "+57" },
    { name: "Chile", flag: "🇨🇱", code: "CL", dialCode: "+56" },
    { name: "Peru", flag: "🇵🇪", code: "PE", dialCode: "+51" },
    { name: "China", flag: "🇨🇳", code: "CN", dialCode: "+86" },
    { name: "Japan", flag: "🇯🇵", code: "JP", dialCode: "+81" },
    { name: "Australia", flag: "🇦🇺", code: "AU", dialCode: "+61" },
    { name: "India", flag: "🇮🇳", code: "IN", dialCode: "+91" },
    { name: "Russia", flag: "🇷🇺", code: "RU", dialCode: "+7" },
    { name: "South Korea", flag: "🇰🇷", code: "KR", dialCode: "+82" },
    { name: "Turkey", flag: "🇹🇷", code: "TR", dialCode: "+90" },
    { name: "Venezuela", flag: "🇻🇪", code: "VE", dialCode: "+58" },
];

export const defaultCountry: CountryCode = {
    name: "Venezuela",
    flag: "🇻🇪",
    code: "VE",
    dialCode: "+58",
};