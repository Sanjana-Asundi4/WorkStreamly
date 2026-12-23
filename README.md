# Workstreamly – Project & Client Management System

# About the Project

Workstreamly is a web-based Project and Client Management System developed to simplify and organize project-related business activities in one centralized platform. The application is designed to help users efficiently manage client details, create and track projects, organize project categories, monitor deliverables, and maintain payment records.

Managing multiple clients and projects manually can become difficult, especially when project details, deadlines, deliverables, and payments are maintained separately. Workstreamly addresses this problem by providing a centralized system where important project and client information can be stored, accessed, updated, and managed easily.

The main objective of Workstreamly is to improve project organization, reduce manual record-keeping, maintain accurate information, and make project management more convenient through a simple and user-friendly interface.

# Project Objectives

* Provide a centralized platform for managing clients and projects.

* Simplify project creation, updating, viewing, and deletion.

* Maintain organized client and project information.

* Categorize projects for easier identification and management.

* Track project deliverables and related information.

* Maintain payment records associated with projects.

* Display important project information through a dashboard.

* Reduce manual work and improve overall workflow efficiency.


## Live Demo
- **App URL:** [https://workstreamly-production.up.railway.app]
- **Hosting:** Railway (Project: `wholesome-fulfillment`, environment: `production`)

## Key Features
- **Project & Client Tracking:** Organize active work across `clients`, `projects`, and `categories`.
- **Deliverables Management:** Track milestones and outputs tied to each project in `deliverables`.
- **Payment Records:** Monitor billing and payment status via `payments`.
- **Cloud-Ready Configuration:** Uses `dotenv` and `mysql2/promise` with automatic fallback to Railway's `MYSQL_*` environment variables and dynamic `PORT` binding.

## Tech Stack
- **Backend:** Node.js, Express, `mysql2/promise`, `dotenv`
- **Frontend:** HTML, CSS, JavaScript (`frontend/index.html`, `frontend/script.js`, `frontend/style.css`)
- **Database:** MySQL (`categories`, `clients`, `deliverables`, `payments`, `projects`)
- **Source Control & Deployment:** GitHub (`Sanjana-Asundi4/WorkStreamly`) + Railway

## Project Structure

- `frontend/` — `index.html`, `script.js`, `style.css`
- `db.js`
- `server.js`
- `schema.sql`
- `package.json`
- `package-lock.json`


## Conclusion

WorkStreamly provides a centralized and organized approach to managing clients, projects, deliverables, and payments. By combining a simple frontend, an Express.js backend, and a MySQL database, the system aims to make project-related activities easier to manage and information more accessible.

- **Project Name:** Workstreamly
- **Project Type:** Web-Based Project and Client Management System
- **Backend:** Node.js and Express.js
- **Database:** MySQL
- **Deployment Platform:** Railway
