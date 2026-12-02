import { useEffect, useState } from 'react';
import { Alert, Container, Card, Row, Col, Form } from 'react-bootstrap';
import {
    Chart as ChartJS,
    CategoryScale,
    LinearScale,
    PointElement,
    LineElement,
    Title,
    Tooltip,
    Legend,
    BarElement,
} from 'chart.js';
import { Line, Bar } from 'react-chartjs-2';
import { format, subDays } from 'date-fns';
import client from '../api/client.tsx';
import type { Stats, StatsRange } from '../api/client.tsx';
import { useAppState } from '../context.tsx';

ChartJS.register(
    CategoryScale,
    LinearScale,
    PointElement,
    LineElement,
    BarElement,
    Title,
    Tooltip,
    Legend
);

export function Stats() {
    const { state: appState } = useAppState();
    const [stats, setStats] = useState<Stats | null>(null);
    const [rangeStats, setRangeStats] = useState<StatsRange | null>(null);
    const [rangeError, setRangeError] = useState(false);
    const [dateRange, setDateRange] = useState(7); // days

    useEffect(() => {
        // Fetch today's stats
        client.getStats()
            .then(r => r.json())
            .then(setStats)
            .catch(console.error);

        // Fetch range stats
        let ignore = false;
        const to = new Date();
        const from = subDays(to, dateRange);
        client.getStatsRange(from, to)
            .then(async response => {
                if (!response.ok) {
                    throw new Error(`Stats range request failed with status ${response.status}`);
                }

                const data: StatsRange = await response.json();
                if (!Array.isArray(data?.items)) {
                    throw new Error('Invalid stats range response');
                }

                if (!ignore) {
                    setRangeStats(data);
                    setRangeError(false);
                }
            })
            .catch(error => {
                if (!ignore) {
                    console.error(error);
                    setRangeStats(null);
                    setRangeError(true);
                }
            });

        return () => {
            ignore = true;
        };
    }, [dateRange]);

    const lineChartData = {
        labels: rangeStats?.items.map(item => format(new Date(item.date), 'MMM d')) || [],
        datasets: [
            {
                label: 'Total Words Learned',
                data: rangeStats?.items.map(item => item.total_words_learned) || [],
                borderColor: 'rgb(75, 192, 192)',
                tension: 0.1,
            },
        ],
    };

    const barChartData = {
        labels: rangeStats?.items.map(item => format(new Date(item.date), 'MMM d')) || [],
        datasets: [
            {
                label: 'Words Guessed',
                data: rangeStats?.items.map(item => item.words_guessed) || [],
                backgroundColor: 'rgba(75, 192, 192, 0.5)',
            },
            {
                label: 'Words Missed',
                data: rangeStats?.items.map(item => item.words_missed) || [],
                backgroundColor: 'rgba(255, 99, 132, 0.5)',
            },
        ],
    };

    const chartOptions = {
        responsive: true,
        plugins: {
            legend: {
                position: 'top' as const,
            },
        },
        scales: {
            y: {
                beginAtZero: true,
            },
        },
    };

    const lineChartOptions = {
        ...chartOptions,
        scales: {
            ...chartOptions.scales,
            y: {
                min: Math.max(0, Math.min(...(rangeStats?.items.map(item => item.total_words_learned) || [0])) - 1),
            },
        },
    };

    return (
        <Container>
            <h1 className="mb-4">Statistics</h1>

            <Row className="mb-4">
                <Col md={3}>
                    <Card>
                        <Card.Body>
                            <Card.Title>Today's Progress</Card.Title>
                            <div className="d-flex justify-content-between align-items-center">
                                <div>
                                    <div className="text-success">Guessed: {stats?.words_guessed || 0}</div>
                                    <div className="text-danger">Missed: {stats?.words_missed || 0}</div>
                                </div>
                                <div className="text-primary">
                                    Total Learned: {stats?.total_words_learned || 0}
                                </div>
                            </div>
                        </Card.Body>
                    </Card>
                </Col>
                <Col md={3}>
                    <Card>
                        <Card.Body>
                            <Card.Title>Learning Batch</Card.Title>
                            <div className="text-primary">
                                In batch: {appState.stats?.batched ?? 0}
                            </div>
                            <div className="text-secondary">
                                Waiting in queue: {appState.stats?.queued ?? 0}
                            </div>
                        </Card.Body>
                    </Card>
                </Col>
                <Col md={6}>
                    <Form.Group>
                        <Form.Label>Time Range</Form.Label>
                        <Form.Select
                            value={dateRange}
                            onChange={(e) => setDateRange(Number(e.target.value))}
                        >
                            <option value={7}>Last 7 days</option>
                            <option value={14}>Last 14 days</option>
                            <option value={30}>Last 30 days</option>
                            <option value={90}>Last 90 days</option>
                            <option value={180}>Last 180 days</option>
                            <option value={360}>Last 360 days</option>
                        </Form.Select>
                    </Form.Group>
                </Col>
            </Row>

            {rangeError && <Alert variant="danger">Could not load chart data for this time range.</Alert>}
            <Row className="mb-4">
                <Col md={6}>
                    <Card>
                        <Card.Body>
                            <Card.Title>Total Words Learned Over Time</Card.Title>
                            <Line data={lineChartData} options={lineChartOptions} />
                        </Card.Body>
                    </Card>
                </Col>
                <Col md={6}>
                    <Card>
                        <Card.Body>
                            <Card.Title>Daily Words Progress</Card.Title>
                            <Bar data={barChartData} options={chartOptions} />
                        </Card.Body>
                    </Card>
                </Col>
            </Row>
        </Container>
    );
} 
