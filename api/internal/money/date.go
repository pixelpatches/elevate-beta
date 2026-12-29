// Package money holds Elevate's money rules as pure functions: bill
// splitting, catch-up, surplus roll-forward, pace and the week summary.
// It has no database or HTTP code, so every rule can be tested in isolation
// with a fixed "today".
//
// Money is always integer cents (Cents). Calendar days are Date values,
// which never carry a time of day, so time zones and daylight saving can't
// shift a due date. The caller decides what "today" is in the household's
// time zone (see Today).
package money

import (
	"database/sql/driver"
	"encoding/json"
	"fmt"
	"time"
)

// Date is a calendar day, stored as days since 1970-01-01.
type Date int32

// DateOf builds a Date from a year, month and day. Out-of-range values
// normalize the way time.Date does (Feb 30 becomes Mar 2).
func DateOf(year int, month time.Month, day int) Date {
	t := time.Date(year, month, day, 0, 0, 0, 0, time.UTC)
	return Date(t.Unix() / 86400)
}

// DateFromTime returns the calendar day t falls on in t's location.
func DateFromTime(t time.Time) Date {
	y, m, d := t.Date()
	return DateOf(y, m, d)
}

// Today returns the current calendar day in loc.
func Today(now time.Time, loc *time.Location) Date {
	return DateFromTime(now.In(loc))
}

// ParseDate reads a YYYY-MM-DD string.
func ParseDate(s string) (Date, error) {
	t, err := time.Parse(time.DateOnly, s)
	if err != nil {
		return 0, fmt.Errorf("date %q: want YYYY-MM-DD", s)
	}
	return DateFromTime(t), nil
}

// Time returns midnight UTC on d.
func (d Date) Time() time.Time { return time.Unix(int64(d)*86400, 0).UTC() }

// String formats d as YYYY-MM-DD.
func (d Date) String() string { return d.Time().Format(time.DateOnly) }

// AddDays returns d moved n days (n may be negative).
func (d Date) AddDays(n int) Date { return d + Date(n) }

// DaysUntil returns the number of days from d to other (negative if other
// is earlier).
func (d Date) DaysUntil(other Date) int { return int(other - d) }

// Weekday returns the day of the week.
func (d Date) Weekday() time.Weekday { return d.Time().Weekday() }

// AddMonths moves d by n months, clamping to the last day of the target
// month (Jan 31 + 1 month = Feb 28 or 29).
func (d Date) AddMonths(n int) Date {
	y, m, day := d.Time().Date()
	first := time.Date(y, m+time.Month(n), 1, 0, 0, 0, 0, time.UTC)
	last := first.AddDate(0, 1, -1).Day()
	if day > last {
		day = last
	}
	return DateOf(first.Year(), first.Month(), day)
}

// MonthStart returns the first day of d's calendar month.
func (d Date) MonthStart() Date {
	y, m, _ := d.Time().Date()
	return DateOf(y, m, 1)
}

// MonthEnd returns the last day of d's calendar month.
func (d Date) MonthEnd() Date { return d.MonthStart().AddMonths(1).AddDays(-1) }

// MarshalJSON writes "YYYY-MM-DD".
func (d Date) MarshalJSON() ([]byte, error) { return json.Marshal(d.String()) }

// UnmarshalJSON reads "YYYY-MM-DD".
func (d *Date) UnmarshalJSON(b []byte) error {
	var s string
	if err := json.Unmarshal(b, &s); err != nil {
		return fmt.Errorf("date: want a YYYY-MM-DD string")
	}
	v, err := ParseDate(s)
	if err != nil {
		return err
	}
	*d = v
	return nil
}

// Scan reads a Postgres date (database/sql Scanner, also used by pgx).
func (d *Date) Scan(src any) error {
	switch v := src.(type) {
	case time.Time:
		*d = DateOf(v.Year(), v.Month(), v.Day())
		return nil
	case string:
		p, err := ParseDate(v)
		*d = p
		return err
	case []byte:
		p, err := ParseDate(string(v))
		*d = p
		return err
	}
	return fmt.Errorf("date: can't scan %T", src)
}

// Value writes d as a Postgres date (database/sql/driver Valuer).
func (d Date) Value() (driver.Value, error) { return d.Time(), nil }
