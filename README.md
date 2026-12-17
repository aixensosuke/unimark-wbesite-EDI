# College Attendance System

## Project Overview

This project is a collaborative effort to build a comprehensive college attendance website. The system aims to streamline the process of tracking and managing student attendance, providing an efficient and user-friendly interface for both students and faculty.

## Features

- **User Authentication**: Secure login for students, faculty, and administrators.
- **Attendance Tracking**: Easy marking of attendance with real-time updates.
- **Reports Generation**: Automated generation of attendance reports for analysis.
- **Notifications**: Alerts for students and faculty regarding attendance status.
- **Admin Dashboard**: Centralized control panel for managing users and system settings.
- **Professional Organizer**: Helps user organize their academic and professional lives.

## Team Members

- **Mandar Navarkar** - Project Manager/Head
- **Atharva Ghule** - Frontend Developer / Database Administrator
- **Usmeet Sonawane** - UI/UX Designer
- **Allen Joseph** - Backend Developer
- **Manjeet Patil** - Frontend Developer 

## Technologies Used

- **Frontend**: HTML, CSS, JavaScript, React
- **Backend**: Node.js, Express
- **Database**: MongoDB
- **Version Control**: Git, GitHub

## Preview the frontend

From the repository root, run:

```sh
python -m http.server 8000 --bind 127.0.0.1
```

Open [http://127.0.0.1:8000/FrontEnd/](http://127.0.0.1:8000/FrontEnd/) for the landing page. Run this only on loopback for a local static preview. The app loads shared components from absolute `/FrontEnd/…` paths, so serving `FrontEnd/` as the root breaks the header and footer. Do not use this command to deploy the repository publicly. Signing in, recording attendance, and other backend features are not part of the preview. Use fictional data, not real student information. Some fonts and icons load from external sites.

The separate backend lives in [`BackEnd/`](BackEnd/). See [its setup notes](BackEnd/README.md) if you need to run the API.
