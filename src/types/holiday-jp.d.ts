declare module "@holiday-jp/holiday_jp" {
  const holidayJp: {
    isHoliday(date: Date): boolean;
    between(start: Date, end: Date): { date: Date; name: string; name_en: string }[];
  };
  export default holidayJp;
}
