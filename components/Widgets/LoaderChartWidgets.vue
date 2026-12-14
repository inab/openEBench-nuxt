<template>
	<div>
		<br />
		<v-alert
			v-if="isWidgetLoaded && preparedData && isUnnormalizedRadar"
			class="mt-4"
			type="warning"
			text
			border="left"
		>
			This radar plot uses raw values. Metrics with different scales may not be
			comparable.
		</v-alert>
		<v-alert v-if="emptyMessage" class="mt-4" type="info" text border="left">
			<strong>No visualization available</strong>
			<div>{{ emptyMessage }}</div>
		</v-alert>
		<div v-else class="plot-container">
			<PlotLoading v-if="isChartLoading" class="plot-loader" />
			<v-alert v-if="chartLoadSlow" class="mt-4" type="warning" text>
				The visualization is taking longer than expected to render.
			</v-alert>
			<widget-element
				v-if="isWidgetLoaded && preparedData"
				ref="widget"
				:class="{ 'plot-pending': isChartLoading }"
				:data="preparedData"
				:type="visualizationType"
			></widget-element>
		</div>
	</div>
</template>
<script>
import PlotLoading from '~/components/Widgets/PlotLoading';

export default {
	name: 'LoaderChartWidgets',
	components: { PlotLoading },
	props: {
		data: {
			type: Object,
			required: true,
		},
		metrics: {
			type: Array,
			required: false,
			default() {
				return [];
			},
		},
		representation: {
			type: Object,
			default: null,
		},
	},
	data() {
		return {
			fetchedData: Object,
			preparedData: null,
			visualizationType: null,
			isWidgetLoaded: false,
			emptyMessage: null,
			isChartLoading: true,
			chartLoadSlow: false,
			isActive: true,
		};
	},
	computed: {
		isUnnormalizedRadar() {
			return (
				this.representation?.type === 'radar-plot' &&
				!this.representation.metrics_series.some((metric) => metric.scale)
			);
		},
	},
	async mounted() {
		this.fetchDataAndRender(this.data);
		if (!this.preparedData) {
			this.isChartLoading = false;
			return;
		}
		this.chartTimeout = setTimeout(() => {
			this.isChartLoading = false;
			this.chartLoadSlow = true;
		}, 20000);
		try {
			await import('@inb/oeb-widgets-graphs');
			if (!this.isActive) return;
			this.isWidgetLoaded = true;
			await this.$nextTick();
			await this.waitForChart();
		} catch (error) {
			if (!this.isActive) return;
			console.error('Failed to load graph widgets', error);
			clearTimeout(this.chartTimeout);
			this.isChartLoading = false;
			if (this.isWidgetLoaded) {
				this.chartLoadSlow = true;
			} else {
				this.emptyMessage =
					'The visualization could not be loaded. Please try again later.';
			}
		}
	},
	beforeDestroy() {
		this.isActive = false;
		clearTimeout(this.chartTimeout);
		this.chartObserver?.disconnect();
	},
	methods: {
		async waitForChart() {
			const widget = this.$refs.widget;
			await widget.updateComplete;
			if (!this.isActive) return;
			const chart = widget.shadowRoot?.querySelector(
				'bar-plot, scatter-plot, box-plot, radar-plot, aggregated-bar-plot, technical-small-multiples'
			);
			if (!chart) throw new Error('Graph widget did not create a chart');
			await chart.updateComplete;
			if (!this.isActive) return;
			const root = chart.shadowRoot;
			if (!root) throw new Error('Graph widget has no chart content');

			// The package does not expose a chart-ready event; Plotly creates traces asynchronously.
			const checkChart = () => {
				const plots = root.querySelectorAll('.js-plotly-plot');
				const hasChart = Array.from(plots).some(
					(plot) =>
						plot.data?.length && plot.querySelector('svg.main-svg .trace')
				);
				if (hasChart || root.querySelector('.notice[role="alert"]')) {
					clearTimeout(this.chartTimeout);
					this.chartObserver.disconnect();
					this.isChartLoading = false;
					this.chartLoadSlow = false;
				}
			};
			this.chartObserver = new MutationObserver(checkChart);
			this.chartObserver.observe(root, { childList: true, subtree: true });
			checkChart();
		},
		// Prepare data
		fetchDataAndRender(data) {
			const inlineData = data.datalink?.inline_data;
			const visualization = inlineData?.visualization;
			const type = this.representation?.type ?? visualization?.type;
			this.preparedData = null;
			this.emptyMessage = null;

			if (!type) {
				this.emptyMessage =
					'This dataset does not specify a visualization type.';
				return;
			}

			if (type === 'box-plot' && data.graphDataError) {
				this.emptyMessage =
					'The plot data could not be loaded. Please try again later.';
				return;
			}

			if (this.representation) {
				if (
					!['radar-plot', 'aggregated-bar-plot', 'technical-raw-plot'].includes(
						type
					)
				) {
					this.emptyMessage = `The visualization type "${type}" is not supported yet.`;
					return;
				}
				if (
					!Array.isArray(inlineData?.challenge_participants) ||
					!inlineData.challenge_participants.length ||
					!Array.isArray(this.representation.metrics_series) ||
					!this.representation.metrics_series.length ||
					inlineData.challenge_participants.some(
						(participant) =>
							!participant?.label ||
							!participant.metric_id ||
							!Number.isFinite(participant.values?.[0]?.v)
					)
				) {
					this.emptyMessage =
						'This dataset does not contain plot data or metric definitions.';
					return;
				}
				this.preparedData = JSON.stringify({
					...inlineData,
					_id: data._id,
					dates: inlineData.dates ?? data.dates,
					visualization: {
						...visualization,
						representations: [this.representation],
					},
				});
				this.visualizationType = type;
				return;
			}

			const participants =
				type === 'box-plot'
					? data.graphData
					: inlineData?.challenge_participants;
			if (
				['radar-plot', 'bar-plot', '2D-plot', 'box-plot'].includes(type) &&
				(!Array.isArray(participants) || !participants.length)
			) {
				this.emptyMessage =
					'There are no participant results available for this plot.';
				return;
			}

			if (type === 'radar-plot') {
				const entries = participants;
				const participantLabel = data.label ?? data.name ?? '';
				const dates = visualization.dates ?? data.dates;
				const modification =
					typeof dates === 'object' && dates !== null && 'modification' in dates
						? dates.modification
						: dates ?? null;
				const metricIds = [
					...new Set(
						entries
							.map((entry) => entry.label)
							.filter((metricId) => metricId != null && metricId !== '')
							.map((metricId) => String(metricId))
					),
				];
				const metricsSeries = metricIds.map((metricId) => {
					const metric = this.metrics.find((candidate) => {
						const rawId =
							candidate._metadata?.['level_2:metric_id'] ?? candidate._id;
						return rawId != null && String(rawId) === metricId;
					});

					return {
						metric_id: metricId,
						title:
							metric?.title ||
							metric?.metrics_label ||
							metric?.orig_id ||
							metricId,
						...(metric?.optimization
							? { optimization: metric.optimization }
							: {}),
					};
				});

				this.preparedData = JSON.stringify({
					_id: data._id ?? data.key,
					challenge_participants: entries.map((entry) => ({
						label: participantLabel,
						metric_id: entry.label,
						values: [{ v: entry.value, e: entry.error ?? 0 }],
					})),
					visualization: {
						dates: { modification },
						representations: [
							{
								type: 'radar-plot',
								metrics_series: metricsSeries,
							},
						],
					},
				});
				this.visualizationType = type;
				return;
			}

			// Prepare the data to pass to the component
			const preparedData = {
				_id: data._id,
				dates: data.dates,
				dataset_contact_ids: data.dataset_contact_ids,
				inline_data: {
					challenge_participants: [],
					visualization: {},
				},
			};

			// Prepare specific data for Plots
			if (type === 'bar-plot') {
				// Process challenge_participants data for BarPlot
				data.datalink.inline_data.challenge_participants.forEach(
					(participant) => {
						const preparedParticipant = {
							tool_id: participant.tool_id,
							metric_value: participant.metric_value,
							stderr: participant.stderr,
						};
						preparedData.inline_data.challenge_participants.push(
							preparedParticipant
						);
					}
				);
				// Process visualization data for BarPlot
				const visualization = data.datalink.inline_data.visualization;
				preparedData.inline_data.visualization = {
					metric: visualization.metric,
					type: visualization.type,
				};
			} else if (type === '2D-plot') {
				// Process challenge_participants data for ScatterPlot
				data.datalink.inline_data.challenge_participants.forEach(
					(participant) => {
						const preparedParticipant = {
							tool_id: participant.tool_id,
							metric_x: participant.metric_x,
							stderr_x: participant.stderr_x,
							metric_y: participant.metric_y,
							stderr_y: participant.stderr_y,
						};
						preparedData.inline_data.challenge_participants.push(
							preparedParticipant
						);
					}
				);

				// Process visualization data for ScatterPlot
				const visualization = data.datalink.inline_data.visualization;
				const optimization = visualization.optimization
					? visualization.optimization
					: null;

				let xAxis = null;
				let yAxis = null;

				if (this.metrics.length > 0) {
					const metricNames = this.getMetricsNames(
						visualization.x_axis,
						visualization.y_axis
					);
					xAxis = metricNames.metricX;
					yAxis = metricNames.metricY;
				} else {
					xAxis = visualization.x_axis;
					yAxis = visualization.y_axis;
				}

				preparedData.inline_data.visualization = {
					type: visualization.type,
					x_axis: xAxis,
					y_axis: yAxis,
					optimization,
				};
			} else if (type === 'box-plot') {
				// Process visualization data for ScatterPlot
				const visualization = data.datalink.inline_data.visualization;
				const optimization = visualization.optimization
					? visualization.optimization
					: null;

				preparedData.inline_data.visualization = {
					type: visualization.type,
					y_axis: visualization.y_axis ?? null,
					optimization,
				};

				data.graphData.forEach((participant) => {
					const preparedParticipant = {
						name: participant.name,
						metric_id: participant.metric_id,
						q1: participant.q1,
						mean: participant.mean,
						median: participant.median,
						q3: participant.q3,
						lowerfence: participant.lowerfence,
						upperfence: participant.upperfence,
					};
					preparedData.inline_data.challenge_participants.push(
						preparedParticipant
					);
				});
			} else {
				this.emptyMessage = `The visualization type "${type}" is not supported yet.`;
				return;
			}

			// Check the display type and set the corresponding status
			if (visualization && type) {
				this.preparedData = JSON.stringify(preparedData);
				this.visualizationType = type;
			}
		},

		// Get metrics title
		getMetricsNames(metricX, metricY) {
			if (this.metrics.length === 0) return [];

			const metricNames = { metricX, metricY };
			this.metrics.forEach((metric) => {
				const metricId = metric._metadata?.['level_2:metric_id'] ?? metric._id;
				if (metricId === metricX) metricNames.metricX = metric.title;
				if (metricId === metricY) metricNames.metricY = metric.title;
			});

			return metricNames;
		},
	},
};
</script>

<style scoped>
.plot-container {
	position: relative;
	min-height: 260px;
}

.plot-loader {
	position: absolute;
	inset: 0;
	z-index: 1;
}

.plot-pending {
	visibility: hidden;
}
</style>
