
import axios from "axios";
import "bootstrap/dist/css/bootstrap.min.css";
import {
   ArcElement,
   BarElement,
   CategoryScale,
   Chart as ChartJS,
   Legend,
   LinearScale,
   LineElement,
   PointElement,
   Title,
   Tooltip,
} from "chart.js";
import L from "leaflet";
import "leaflet.heat";
import "leaflet/dist/leaflet.css";
import { useEffect, useState } from "react";
import { Tooltip as BSTooltip, OverlayTrigger } from "react-bootstrap";
import { Bar, Line, Pie } from "react-chartjs-2";
import { MapContainer, Marker, Popup, TileLayer, useMap } from "react-leaflet";
import MarkerClusterGroup from "react-leaflet-markercluster";
import Select from "react-select";

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend, ArcElement, PointElement, LineElement);

const HeatLayer = ({ points }) => {
  const map = useMap();
  useEffect(() => {
    const heat = L.heatLayer(points, { radius: 25, blur: 15, maxZoom: 10 }).addTo(map);
    return () => map.removeLayer(heat);
  }, [points, map]);
  return null;
};

const Dashboard = () => {
  const [logs, setLogs] = useState([]);
  const [ipOrigins, setIpOrigins] = useState({});
  const [filters, setFilters] = useState({
    log_level: "",
    rule_id: "",
    server_name: "",
     method: "",
     severity: "",
    country: []
  });
  const [search, setSearch] = useState("");

  const fetchLogs = () => {
    axios.get("http://192.168.176.16:3000/api/logs")
      .then(res => setLogs(res.data))
      .catch(err => console.error(err));
  };

  useEffect(() => {
    fetchLogs();
    const interval = setInterval(fetchLogs, 10 * 60 * 1000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const uniqueIps = [...new Set(logs.map(log => log.client_ip))];
    uniqueIps.forEach(ip => {
      if (!ipOrigins[ip]) {
        axios.get(`http://ip-api.com/json/${ip}`)
          .then(res => {
            setIpOrigins(prev => ({
              ...prev,
              [ip]: {
                country: res.data.country || "Unknown",
                lat: res.data.lat || 0,
                lon: res.data.lon || 0
              }
            }));
          })
          .catch(() => {
            setIpOrigins(prev => ({ ...prev, [ip]: { country: "Unknown", lat: 0, lon: 0 } }));
          });
      }
    });
  }, [logs]);

  const countBy = (key) => {
    return logs.reduce((acc, log) => {
      const value = log[key];
      if (value) acc[value] = (acc[value] || 0) + 1;
      return acc;
    }, {});
  };

  const filteredLogs = logs.filter(log => {
  const method = log.http_request?.split(" ")[0] || "";
  const country = ipOrigins[log.client_ip]?.country || "Unknown";

  const matchesFilters =
    (filters.log_level.length === 0 || filters.log_level.includes(log.log_level)) &&
    (filters.rule_id.length === 0 || filters.rule_id.includes(log.rule_id)) &&
    (filters.server_name.length === 0 || filters.server_name.includes(log.server_name)) &&
    (filters.method.length === 0 || filters.method.includes(method)) &&
    (filters.severity.length === 0 || filters.severity.includes(log.severity)) &&
    (filters.country.length === 0 || filters.country.includes(country));

  const matchesSearch =
    search === "" ||
    log.client_ip.includes(search) ||
    log.uri?.toLowerCase().includes(search.toLowerCase()) ||
    log.message?.toLowerCase().includes(search.toLowerCase());

  return matchesFilters && matchesSearch;
});


  const ruleCount = countBy("rule_id");
  const ipCount = countBy("client_ip");
  const methodCount = logs.reduce((acc, log) => {
    const method = log.http_request?.split(" ")[0] || "UNKNOWN";
    acc[method] = (acc[method] || 0) + 1;
    return acc;
  }, {});
  const severityCount = countBy("severity");
  const timeSeries = logs.reduce((acc, log) => {
    const hour = log.timestamp?.slice(0, 13);
    acc[hour] = (acc[hour] || 0) + 1;
    return acc;
  }, {});
  const countryCount = logs.reduce((acc, log) => {
    const country = ipOrigins[log.client_ip]?.country || "Unknown";
    acc[country] = (acc[country] || 0) + 1;
    return acc;
  }, {});

  const logLevels = [...new Set(logs.map(log => log.log_level))];
   const ruleIds = [...new Set(logs.map(log => log.rule_id))];
   const serverNames = [...new Set(logs.map(log => log.server_name))];
   const methods = [...new Set(logs.map(log => log.http_request?.split(" ")[0] || ""))];
   const severities = ["1", "2", "3"];
   const countries = [...new Set(logs.map(log => ipOrigins[log.client_ip]?.country || "Unknown"))];

  const markerIcon = new L.Icon({
    iconUrl: "https://unpkg.com/leaflet@1.7.1/dist/images/marker-icon.png",
    iconSize: [25, 41],
    iconAnchor: [12, 41],
  });

  const heatPoints = Object.entries(ipOrigins)
    .map(([ip, data]) => data.lat && data.lon ? [data.lat, data.lon, 0.5] : null)
    .filter(Boolean);

  const severityBadge = (sev) => {
    if (sev === "1") return <span className="badge bg-danger">High</span>;
    if (sev === "2") return <span className="badge bg-warning text-dark">Medium</span>;
    return <span className="badge bg-success">Low</span>;
  };

  return (
    <div className="container-fluid my-4">
      <h1 className="text-center mb-4">📊 ModSecurity Dashboard</h1>

      {/* Charts */}
      <div className="row">
        <div className="col-md-6 mb-4">
          <div className="card p-3 shadow">
            <h5 className="mb-3 text-primary">Top Rule ID</h5>
            <Bar data={{
              labels: Object.keys(ruleCount),
              datasets: [{ label: "Hits", data: Object.values(ruleCount), backgroundColor: "rgba(54, 162, 235, 0.7)" }]
            }} />
          </div>
        </div>

        <div className="col-md-6 mb-4">
          <div className="card p-3 shadow">
            <h5 className="mb-3 text-danger">Top Client IP</h5>
            <Bar data={{
              labels: Object.keys(ipCount),
              datasets: [{ label: "Hits", data: Object.values(ipCount), backgroundColor: "rgba(255, 99, 132, 0.7)" }]
            }} />
          </div>
        </div>

        <div className="col-md-6 mb-4">
          <div className="card p-3 shadow">
            <h5 className="mb-3 text-success">HTTP Method</h5>
            <Pie data={{
              labels: Object.keys(methodCount),
              datasets: [{ label: "Requests", data: Object.values(methodCount), backgroundColor: ["#007bff", "#28a745", "#ffc107", "#dc3545", "#6f42c1"] }]
            }} />
          </div>
        </div>

        <div className="col-md-6 mb-4">
          <div className="card p-3 shadow">
            <h5 className="mb-3 text-warning">Severity</h5>
            <Pie data={{
              labels: Object.keys(severityCount),
              datasets: [{ label: "Count", data: Object.values(severityCount), backgroundColor: ["#6f42c1", "#e83e8c", "#20c997", "#fd7e14"] }]
            }} />
          </div>
        </div>

        <div className="col-12 mb-4">
          <div className="card p-3 shadow">
            <h5 className="mb-3 text-info">Trend Serangan per Jam</h5>
            <Line data={{
              labels: Object.keys(timeSeries),
              datasets: [{ label: "Serangan", data: Object.values(timeSeries), borderColor: "#ff6384", backgroundColor: "rgba(255, 99, 132, 0.2)", fill: true, tension: 0.3 }]
            }} />
          </div>
        </div>

        <div className="col-12 mb-4">
          <div className="card p-3 shadow">
            <h5 className="mb-3 text-secondary">Top Negara Asal IP Penyerang</h5>
            <Bar data={{
              labels: Object.keys(countryCount),
              datasets: [{ label: "Serangan", data: Object.values(countryCount), backgroundColor: Object.keys(countryCount).map(() => `hsl(${Math.random() * 360}, 70%, 50%)`) }]
            }} />
          </div>
        </div>

        {/* Peta dengan Heatmap dan Marker Cluster */}
        <div className="col-12 mb-4">
          <div className="card p-3 shadow">
            <h5 className="mb-3 text-dark">Peta Dunia Serangan</h5>
            <MapContainer center={[20, 0]} zoom={2} style={{ height: "500px", width: "100%" }}>
              <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
              <HeatLayer points={heatPoints} />
              <MarkerClusterGroup spiderfyOnMaxZoom zoomToBoundsOnClick showCoverageOnHover>
                {Object.entries(ipOrigins).map(([ip, data], index) =>
                  data.lat && data.lon ? (
                    <Marker key={index} position={[data.lat, data.lon]} icon={markerIcon}>
                      <Popup>
                        <strong>IP:</strong> {ip}<br />
                        <strong>Negara:</strong> {data.country}
                      </Popup>
                    </Marker>
                  ) : null
                )}
              </MarkerClusterGroup>
            </MapContainer>
          </div>
        </div>

        {/* Filter */}
        <div className="col-12 mb-4">
          <div className="card p-3 shadow">
            <h5>Filter Log</h5>
            <div className="row">
              <div className="col-md-4 mb-3">
  <label className="form-label">Log Level</label>
  <Select
    isMulti
    options={logLevels.map(l => ({ value: l, label: l }))}
    onChange={(selected) => setFilters({ ...filters, log_level: selected.map(s => s.value) })}
  />
</div>

<div className="col-md-4 mb-3">
  <label className="form-label">Rule ID</label>
  <Select
    isMulti
    options={ruleIds.map(r => ({ value: r, label: r }))}
    onChange={(selected) => setFilters({ ...filters, rule_id: selected.map(s => s.value) })}
  />
</div>

<div className="col-md-4 mb-3">
  <label className="form-label">Server Name</label>
  <Select
    isMulti
    options={serverNames.map(s => ({ value: s, label: s }))}
    onChange={(selected) => setFilters({ ...filters, server_name: selected.map(s => s.value) })}
  />
</div>

<div className="col-md-4 mb-3">
  <label className="form-label">Method</label>
  <Select
    isMulti
    options={methods.map(m => ({ value: m, label: m }))}
    onChange={(selected) => setFilters({ ...filters, method: selected.map(s => s.value) })}
  />
</div>

<div className="col-md-4 mb-3">
  <label className="form-label">Severity</label>
  <Select
    isMulti
    options={severities.map(s => ({
      value: s,
      label: s === "1" ? "High" : s === "2" ? "Medium" : "Low"
    }))}
    onChange={(selected) => setFilters({ ...filters, severity: selected.map(s => s.value) })}
  />
</div>

<div className="col-md-4 mb-3">
  <label className="form-label">Country</label>
  <Select
    isMulti
    options={countries.map(c => ({ value: c, label: c }))}
    onChange={(selected) => setFilters({ ...filters, country: selected.map(s => s.value) })}
  />
</div>

            </div>
            <div className="row mt-2">
              <div className="col-md-12">
                <input type="text" className="form-control" placeholder="Cari IP, URI, atau Message..." value={search} onChange={(e) => setSearch(e.target.value)} />
              </div>
            </div>
          </div>
        </div>

        {/* Log Table */}
        <div className="col-12">
          <div className="card p-3 shadow">
            <h5>Daftar Log</h5>
            <div className="table-responsive">
              <table className="table table-striped table-bordered">
                <thead className="thead-dark">
                  <tr>
                    <th>Timestamp</th>
                    <th>Client IP</th>
                    <th>Asal IP</th>
                    <th>Rule ID</th>
                    <th>Jenis Serangan</th>
                    <th>Parameter</th>
                    <th>Method</th>
                    <th>URI</th>
                    <th>Server Name</th>
                    <th>Severity</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredLogs.slice(0, 100).map((log, index) => (
                    <tr key={index}>
                      <td>{log.timestamp}</td>
                      <td>{log.client_ip}</td>
                      <td>{ipOrigins[log.client_ip]?.country || "Loading..."}</td>
                      <td>{log.rule_id}</td>
                      <td>{log.message}</td>
                      <td>
                        {log.modsec_message_detail ? (
                           <OverlayTrigger
                              placement="top"
                              overlay={<BSTooltip id={`tooltip-${index}`}>{log.modsec_message_detail}</BSTooltip>}
                           >
                              <span style={{ cursor: "pointer", textDecoration: "dotted underline" }}>
                              {log.modsec_message_detail.length > 50
                                 ? log.modsec_message_detail.substring(0, 50) + "..."
                                 : log.modsec_message_detail}
                              </span>
                           </OverlayTrigger>
                        ) : (
                           "-"
                        )}
                        </td>
                      <td>{log.http_request?.split(" ")[0]}</td>
                      <td>{log.uri}</td>
                      <td>{log.server_name}</td>
                      <td>{severityBadge(log.severity)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
};

export default Dashboard;
