import React, { useState, useEffect } from 'react';
import scheduleTemplate from '../data/schedule_template.json';
import Greeting from './Greeting';
import '../index.css';

const WeekViewCalendar = () => {
  // Check localStorage for updated JSON, fallback to scheduleTemplate
  const initialData = JSON.parse(localStorage.getItem('scheduleData')) || scheduleTemplate;
  
  const [formData, setFormData] = useState(initialData.clinicianDetails);
  const [workHours, setWorkHours] = useState(initialData.workHours);
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedDay, setSelectedDay] = useState(null);
  const [modalStartTime, setModalStartTime] = useState('');
  const [modalEndTime, setModalEndTime] = useState('');
  const [copyToAllDays, setCopyToAllDays] = useState(true);
  const [slotModalOpen, setSlotModalOpen] = useState(false);
  const [slotModalData, setSlotModalData] = useState({
    days: [],
    type: 'General Slot',
    start: '12:30',
    end: '17:00',
    index: null,
  });
  const [isEditing, setIsEditing] = useState(false);

  // Clear localStorage after loading to avoid stale data
  useEffect(() => {
    localStorage.removeItem('scheduleData');
  }, []);

  useEffect(() => {
    console.log('workHours updated:', JSON.stringify(workHours, null, 2));
  }, [workHours]);

  const days = [
    { name: 'Monday', dateKey: 'monday', shortName: 'M' },
    { name: 'Tuesday', dateKey: 'tuesday', shortName: 'T' },
    { name: 'Wednesday', dateKey: 'wednesday', shortName: 'W' },
    { name: 'Thursday', dateKey: 'thursday', shortName: 'TH' },
    { name: 'Payday Friday', dateKey: 'pfriday', shortName: 'PF' },
    { name: 'Non-Payday Friday', dateKey: 'nfriday', shortName: 'NF' },
  ];

  const slotTypes = [
    'Protected',
    'General Slot',
    'Intake Slot',
    'IC Backup',
    'Lunch',
    'Staff Meeting',
    'Offsite',
    'Open Appt',
    'CYS Open Slot',
    'Urgent',
    'Initial Psych Eval',
    'IC Intake Eval',
    'IC 24 HR Discharge',
    'In Office Busy',
  ];

  const timeOptions = Array.from({ length: 96 }, (_, i) => {
    const hours = Math.floor(i / 4);
    const minutes = (i % 4) * 15;
    const value = `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`;
    const hour12 = hours % 12 === 0 ? 12 : hours % 12;
    const period = hours < 12 ? 'AM' : 'PM';
    const display = `${hour12}:${minutes.toString().padStart(2, '0')} ${period}`;
    return { value, display };
  });

  const openWorkHoursModal = (day) => {
    setSelectedDay(day);
    setModalStartTime(workHours[day.dateKey]?.start || '08:00');
    setModalEndTime(workHours[day.dateKey]?.end || '17:00');
    setModalOpen(true);
  };

  const closeWorkHoursModal = () => {
    setModalOpen(false);
    setSelectedDay(null);
    setModalStartTime('');
    setModalEndTime('');
    setCopyToAllDays(true);
  };

  const handleUpdateWorkHours = () => {
    if (copyToAllDays) {
      const updatedWorkHours = {};
      days.forEach((day) => {
        updatedWorkHours[day.dateKey] = {
          ...workHours[day.dateKey] || { slots: [] },
          start: modalStartTime,
          end: modalEndTime,
        };
      });
      setWorkHours(updatedWorkHours);
    } else {
      setWorkHours((prev) => ({
        ...prev,
        [selectedDay.dateKey]: {
          ...prev[selectedDay.dateKey] || { slots: [] },
          start: modalStartTime,
          end: modalEndTime,
        },
      }));
    }
    closeWorkHoursModal();
  };

  const openSlotModal = (day, slot = null, index = null) => {
    setSelectedDay(day);
    setIsEditing(!!slot);
    setSlotModalData({
      days: slot ? [day.dateKey] : [day.dateKey],
      type: slot ? slot.type : 'General Slot',
      start: slot ? slot.start : '12:30',
      end: slot ? slot.end : '17:00',
      index,
    });
    setSlotModalOpen(true);
  };

  const closeSlotModal = () => {
    setSlotModalOpen(false);
    setSelectedDay(null);
    setSlotModalData({
      days: [],
      type: 'General Slot',
      start: '12:30',
      end: '17:00',
      index: null,
    });
    setIsEditing(false);
  };

  const timeToMinutes = (time) => {
    const [hours, minutes] = time.split(':').map(Number);
    return hours * 60 + minutes;
  };

  const minutesToTime = (minutes) => {
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return `${hours.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}`;
  };

  const checkSlotOverlap = (newSlot, existingSlots, currentIndex = null) => {
    const newStart = timeToMinutes(newSlot.start);
    const newEnd = timeToMinutes(newSlot.end);
    const overlaps = [];

    existingSlots.forEach((slot, index) => {
      if (currentIndex !== null && index === currentIndex) return;
      const slotStart = timeToMinutes(slot.start);
      const slotEnd = timeToMinutes(slot.end);
      if (newStart < slotEnd && slotStart < newEnd) {
        overlaps.push({ ...slot, index });
      }
    });

    return overlaps;
  };

  const adjustOverlappingSlots = (newSlot, existingSlots, currentIndex = null) => {
    const newStart = timeToMinutes(newSlot.start);
    const newEnd = timeToMinutes(newSlot.end);
    let adjustedSlots = [...existingSlots];
    const overlaps = checkSlotOverlap(newSlot, adjustedSlots, currentIndex);

    overlaps.forEach((slot) => {
      const slotStart = timeToMinutes(slot.start);
      const slotEnd = timeToMinutes(slot.end);
      const slotDuration = slotEnd - slotStart;
      const slotIndex = slot.index;

      adjustedSlots.splice(slotIndex, 1);

      if (slotStart < newStart) {
        adjustedSlots.push({
          type: slot.type,
          start: minutesToTime(slotStart),
          end: minutesToTime(newStart),
        });
      }
      if (slotEnd > newEnd) {
        adjustedSlots.push({
          type: slot.type,
          start: minutesToTime(newEnd),
          end: minutesToTime(slotEnd),
        });
      } else if (slotEnd <= newEnd && slotStart >= newStart) {
        const newSlotEnd = newEnd;
        adjustedSlots.push({
          type: slot.type,
          start: minutesToTime(newSlotEnd),
          end: minutesToTime(newSlotEnd + slotDuration),
        });
      }
    });

    adjustedSlots.sort((a, b) => timeToMinutes(a.start) - timeToMinutes(b.start));
    return adjustedSlots;
  };

  const handleSlotSubmit = () => {
    const { days, type, start, end, index } = slotModalData;
    const newSlot = { type, start, end };

    const allOverlaps = [];
    days.forEach((dayKey) => {
      const daySlots = [...(workHours[dayKey]?.slots || [])];
      const overlaps = checkSlotOverlap(newSlot, daySlots, isEditing ? index : null);
      if (overlaps.length > 0) {
        allOverlaps.push({ dayKey, overlaps });
      }
    });

    let confirmed = true;
    if (allOverlaps.length > 0) {
      const overlapDetails = allOverlaps
        .map(({ dayKey, overlaps }) => {
          const dayName = days.find((d) => d.dateKey === dayKey)?.name || dayKey;
          return `${dayName}: ${overlaps
            .map((slot) => `${slot.type} (${slot.start}–${slot.end})`)
            .join(', ')}`;
        })
        .join('; ');
      const confirmMessage = `This slot overlaps with: ${overlapDetails}. Adjust overlapping slots?`;
      confirmed = window.confirm(confirmMessage);
    }

    if (!confirmed) {
      return;
    }

    setWorkHours((prev) => {
      const updatedWorkHours = { ...prev };

      days.forEach((dayKey) => {
        let daySlots = [...(updatedWorkHours[dayKey]?.slots || [])];

        if (allOverlaps.some((o) => o.dayKey === dayKey)) {
          daySlots = adjustOverlappingSlots(newSlot, daySlots, isEditing ? index : null);
        }

        if (isEditing && index !== null && index >= 0) {
          daySlots[index] = newSlot;
        } else {
          daySlots.push(newSlot);
        }

        daySlots.sort((a, b) => timeToMinutes(a.start) - timeToMinutes(b.start));

        updatedWorkHours[dayKey] = {
          ...updatedWorkHours[dayKey] || { start: '08:00', end: '17:00' },
          slots: daySlots,
        };
      });

      return updatedWorkHours;
    });

    closeSlotModal();
  };

  const handleDeleteSlot = (dayKey, slotIndex) => {
    const slot = workHours[dayKey]?.slots[slotIndex];
    if (!slot) return;
    const confirmMessage = `Are you sure you want to delete this slot: ${slot.type} (${slot.start}–${slot.end})?`;
    if (!window.confirm(confirmMessage)) return;

    setWorkHours((prev) => {
      const updatedWorkHours = { ...prev };
      const daySlots = [...(updatedWorkHours[dayKey]?.slots || [])];
      daySlots.splice(slotIndex, 1);
      updatedWorkHours[dayKey] = {
        ...updatedWorkHours[dayKey] || { start: '08:00', end: '17:00' },
        slots: daySlots,
      };
      return updatedWorkHours;
    });
  };

  const handleFormChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSlotFormChange = (e) => {
    const { name, value, type: inputType, checked } = e.target;
    if (name === 'days') {
      setSlotModalData((prev) => {
        const newDays = checked
          ? [...prev.days, value]
          : prev.days.filter((d) => d !== value);
        return { ...prev, days: newDays };
      });
    } else {
      setSlotModalData({ ...prev, [name]: value });
    }
  };

  const handleJsonUpdate = () => {
    const textarea = document.getElementById('work-hours-json');
    try {
      const updatedData = JSON.parse(textarea.value);
      if (!updatedData.clinicianDetails || !updatedData.workHours) {
        alert('Invalid JSON: Must contain "clinicianDetails" and "workHours" properties.');
        return;
      }
      localStorage.setItem('scheduleData', JSON.stringify(updatedData));
      window.location.reload();
    } catch (error) {
      alert('Invalid JSON: Please check the syntax and try again.');
    }
  };

  const mergeAdjacentSlots = (slots) => {
    if (slots.length <= 1) return slots;
    const merged = [];
    let currentSlot = { ...slots[0] };

    for (let i = 1; i < slots.length; i++) {
      const nextSlot = slots[i];
      if (
        currentSlot.type === nextSlot.type &&
        timeToMinutes(currentSlot.end) === timeToMinutes(nextSlot.start)
      ) {
        currentSlot.end = nextSlot.end;
      } else {
        merged.push(currentSlot);
        currentSlot = { ...nextSlot };
      }
    }
    merged.push(currentSlot);
    return merged;
  };

  const generateDefaultSlots = (workStart, workEnd, existingSlots) => {
    const workStartMinutes = timeToMinutes(workStart);
    const workEndMinutes = timeToMinutes(workEnd);
    const dayStartMinutes = 0;
    const dayEndMinutes = 24 * 60;
    const sortedSlots = [...existingSlots].sort((a, b) => timeToMinutes(a.start) - timeToMinutes(b.start));
    const defaultSlots = [];

    if (workStartMinutes > dayStartMinutes) {
      defaultSlots.push({
        type: 'Off Duty',
        start: '00:00',
        end: workStart,
      });
    }

    let currentTime = workStartMinutes;
    sortedSlots.forEach((slot) => {
      const slotStart = timeToMinutes(slot.start);
      if (currentTime < slotStart) {
        defaultSlots.push({
          type: 'General Slot',
          start: minutesToTime(currentTime),
          end: minutesToTime(slotStart),
        });
      }
      currentTime = Math.max(currentTime, timeToMinutes(slot.end));
    });

    if (currentTime < workEndMinutes) {
      defaultSlots.push({
        type: 'General Slot',
        start: minutesToTime(currentTime),
        end: minutesToTime(workEndMinutes),
      });
    }

    if (workEndMinutes < dayEndMinutes) {
      defaultSlots.push({
        type: 'Off Duty',
        start: workEnd,
        end: '24:00',
      });
    }

    return defaultSlots;
  };

  const hours = Array.from({ length: 24 }, (_, i) => `${i.toString().padStart(2, '0')}:00`);

  return (
    <div className="calendar-container">
      <div className="navbar">
        <h1 className="navbar-title">EHR Appointment Slot Scheduler</h1>
        <Greeting />
        <div className="navbar-buttons">
          <button className="nav-button">New Schedule</button>
          <button className="nav-button">Modification of Current Schedule</button>
          <button className="nav-button">Cancellation of a Schedule</button>
        </div>
      </div>
      <div className="calendar-content">
        <form className="clinician-form">
          <div className="form-group">
            <label htmlFor="clinician-name">Name of Clinician:</label>
            <input
              type="text"
              id="clinician-name"
              name="nameOfClinician"
              value={formData.nameOfClinician}
              onChange={handleFormChange}
            />
          </div>
          <div className="form-group">
            <label htmlFor="license-role">License/Role:</label>
            <input
              type="text"
              id="license-role"
              name="licenseRole"
              value={formData.licenseRole}
              onChange={handleFormChange}
            />
          </div>
          <div className="form-group">
            <label htmlFor="appointment-book">Appointment Book:</label>
            <input
              type="text"
              id="appointment-book"
              name="appointmentBook"
              value={formData.appointmentBook}
              onChange={handleFormChange}
            />
          </div>
          <div className="form-group">
            <label htmlFor="service-chief">Service Chief:</label>
            <input
              type="text"
              id="service-chief"
              name="serviceChief"
              value={formData.serviceChief}
              onChange={handleFormChange}
            />
          </div>
          <div className="form-group">
            <label htmlFor="effective-date">Effective Date of Change:</label>
            <input
              type="date"
              id="effective-date"
              name="effectiveDateOfChange"
              value={formData.effectiveDateOfChange}
              onChange={handleFormChange}
            />
          </div>
          <div className="form-group">
            <label htmlFor="work-location">Primary Work Location:</label>
            <input
              type="text"
              id="work-location"
              name="primaryWorkLocation"
              value={formData.primaryWorkLocation}
              onChange={handleFormChange}
            />
          </div>
        </form>
        <div className="calendar-grid">
          <div className="time-column">
            <div className="time-header"></div>
            {hours.map((hour, idx) => (
              <div key={idx} className="time-slot">
                <div className="time-label">{hour}</div>
                <div className="tick-marks">
                  <div className="tick"></div>
                  <div className="tick"></div>
                  <div className="tick"></div>
                </div>
              </div>
            ))}
          </div>
          {days.map((day, index) => {
            const { start, end, slots = [] } = workHours[day.dateKey] || {
              start: '08:00',
              end: '17:00',
              slots: [],
            };
            const startHour = start ? parseInt(start.split(':')[0], 10) : null;
            const endHour = end ? parseInt(end.split(':')[0], 10) : null;
            const allSlots = mergeAdjacentSlots(
              [...slots, ...generateDefaultSlots(start, end, slots)].sort(
                (a, b) => timeToMinutes(a.start) - timeToMinutes(b.start)
              )
            );

            return (
              <div key={index} className="day-column">
                <div className="day-header">
                  <div className="day-header-content">
                    <span className="day-title">{day.name}</span>
                    <div className="work-hours-display">
                      <span className="work-hours-label">Work Hours:</span>
                      <span>{`${start}–${end}`}</span>
                      <button
                        className="edit-icon"
                        onClick={() => openWorkHoursModal(day)}
                        aria-label={`Edit work hours for ${day.name}`}
                      >
                        ✏️
                      </button>
                    </div>
                    <button
                      className="add-slot-button"
                      onClick={() => openSlotModal(day)}
                      aria-label={`Add slot for ${day.name}`}
                    >
                      Add Slot
                    </button>
                  </div>
                </div>
                <div className="event-area">
                  {hours.map((hour, idx) => {
                    const hourNum = parseInt(hour.split(':')[0], 10);
                    const isWorkHour = startHour !== null && endHour !== null && hourNum >= startHour && hourNum < endHour;
                    return (
                      <div
                        key={idx}
                        className={`hour-slot ${isWorkHour ? 'work-hour' : 'non-work-hour'}`}
                      ></div>
                    );
                  })}
                  {allSlots.map((slot, slotIdx) => {
                    const startMinutes = timeToMinutes(slot.start);
                    const endMinutes = timeToMinutes(slot.end);
                    const duration = endMinutes - startMinutes;
                    const top = ((startMinutes - timeToMinutes('00:00')) / 60) * 40;
                    const height = (duration / 60) * 40;
                    const isEditable = slot.type !== 'Off Duty';
                    const isStoredSlot = slots.some(
                      (s) => s.type === slot.type && s.start === slot.start && s.end === slot.end
                    );
                    const storedIndex = isEditable && isStoredSlot
                      ? slots.findIndex((s) => s.type === slot.type && s.start === slot.start && s.end === slot.end)
                      : null;

                    return (
                      <div
                        key={slotIdx}
                        className={`slot ${slot.type.toLowerCase().replace(/ /g, '-')}`}
                        style={{
                          top: `${top}px`,
                          height: `${height}px`,
                          zIndex: slotIdx + 1,
                        }}
                      >
                        <span className="slot-label">{`${slot.type} (${slot.start}–${slot.end})`}</span>
                        {isEditable && (
                          <div className="slot-buttons">
                            <button
                              className="slot-edit-button"
                              onClick={() => openSlotModal(day, slot, storedIndex)}
                              aria-label={`Edit slot ${slot.type} for ${day.name}`}
                            >
                              ✏️
                            </button>
                            {isStoredSlot && (
                              <button
                                className="slot-delete-button"
                                onClick={() => handleDeleteSlot(day.dateKey, storedIndex)}
                                aria-label={`Delete slot ${slot.type} for ${day.name}`}
                              >
                                🗑️
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                  {!startHour && !endHour && <p className="no-events">No work hours set</p>}
                </div>
              </div>
            );
          })}
        </div>
        <div className="json-display">
          <button className="json-update-button" onClick={handleJsonUpdate}>
            Update
          </button>
          <label htmlFor="work-hours-json">Current Schedule JSON:</label>
          <textarea
            id="work-hours-json"
            value={JSON.stringify({ clinicianDetails: formData, workHours }, null, 2)}
            onChange={(e) => {
              try {
                const updatedData = JSON.parse(e.target.value);
                setFormData(updatedData.clinicianDetails || formData);
                setWorkHours(updatedData.workHours || workHours);
              } catch (error) {
                // Ignore invalid JSON during typing
              }
            }}
            className="json-textarea"
          />
        </div>
      </div>
      {modalOpen && (
        <div className="modal">
          <div className="modal-content">
            <button
              className="close-button"
              onClick={closeWorkHoursModal}
              aria-label="Close work hours modal"
            >
              ✕
            </button>
            <h2>Please choose your normal start and end times for the day</h2>
            <div className="modal-inputs">
              <div className="time-inputs-row">
                <div className="input-group">
                  <label className="input-label">Start Time</label>
                  <select
                    value={modalStartTime}
                    onChange={(e) => setModalStartTime(e.target.value)}
                    className="time-input"
                  >
                    {timeOptions.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.display}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="input-group">
                  <label className="input-label">End Time</label>
                  <select
                    value={modalEndTime}
                    onChange={(e) => setModalEndTime(e.target.value)}
                    className="time-input"
                  >
                    {timeOptions.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.display}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="checkbox-group">
                <input
                  type="checkbox"
                  checked={copyToAllDays}
                  onChange={(e) => setCopyToAllDays(e.target.checked)}
                  id="copy-to-all"
                />
                <label htmlFor="copy-to-all">Copy to all days</label>
              </div>
            </div>
            <button className="update-button" onClick={handleUpdateWorkHours}>
              Update
            </button>
          </div>
        </div>
      )}
      {slotModalOpen && (
        <div className="modal">
          <div className="modal-content">
            <button
              className="close-button"
              onClick={closeSlotModal}
              aria-label="Close slot modal"
            >
              ✕
            </button>
            <h2>{isEditing ? 'Edit Slot' : 'Add New Slot'}</h2>
            <div className="modal-inputs">
              <div className="input-group">
                <label className="input-label">Days</label>
                <div className="days-checkboxes">
                  {days.map((day) => (
                    <label key={day.dateKey} className="day-checkbox">
                      <input
                        type="checkbox"
                        name="days"
                        value={day.dateKey}
                        checked={slotModalData.days.includes(day.dateKey)}
                        onChange={handleSlotFormChange}
                      />
                      {day.shortName}
                    </label>
                  ))}
                </div>
              </div>
              <div className="input-group">
                <label className="input-label">Type</label>
                <select
                  name="type"
                  value={slotModalData.type}
                  onChange={handleSlotFormChange}
                  className="time-input"
                >
                  {slotTypes.map((type) => (
                    <option key={type} value={type}>
                      {type}
                    </option>
                  ))}
                </select>
              </div>
              <div className="time-inputs-row">
                <div className="input-group">
                  <label className="input-label">Start Time</label>
                  <select
                    name="start"
                    value={slotModalData.start}
                    onChange={handleSlotFormChange}
                    className="time-input"
                  >
                    {timeOptions.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.display}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="input-group">
                  <label className="input-label">End Time</label>
                  <select
                    name="end"
                    value={slotModalData.end}
                    onChange={handleSlotFormChange}
                    className="time-input"
                  >
                    {timeOptions.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.display}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
            <button className="update-button" onClick={handleSlotSubmit}>
              Submit
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default WeekViewCalendar;