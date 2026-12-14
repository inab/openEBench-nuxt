<template>
	<v-container>
		<v-skeleton-loader
			v-if="$store.state.challenge.loading.challenge"
			class="mb-5"
			type="heading, list-item-three-line"
		/>
		<div v-else>
			<h1 class="text-h4">
				{{ challenge.challenge_label }} ({{ challenge._id }})
			</h1>
			<h2 class="text-subtitle-1 font-italic mb-5">
				{{ challenge.name }}
			</h2>
			<!-- TODO -->
			<p class="text--secondary">
				List of tools participating in the challenge, together with a summary of
				the metrics obtained.
			</p>
		</div>

		<v-skeleton-loader
			v-if="
				initialLoading ||
				$store.state.challenge.loading.challenge ||
				$store.state.challenge.loading.participants
			"
			class="mb-5"
			type="heading, list-item-three-line"
		/>
		<div
			v-else-if="$store.state.challenge.error"
			class="block-error"
			align="center"
		>
			<ApiError />
		</div>

		<!-- Participants and metrics available. -->
		<div v-else-if="participants.length > 0">
			<v-skeleton-loader
				v-if="$store.state.challenge.loading.metrics"
				class="mb-5"
				type="heading, list-item-three-line"
			/>
			<challenge-participant-metrics-table
				v-else
				:metrics-table="metricsTable"
			/>

			<v-skeleton-loader
				v-if="$store.state.challenge.loading.participants"
				type="card-heading, image"
			/>
			<div v-else>
				<h2 class="text-h6 mt-8">
					Choose one of the {{ participants.length }} participants whose metrics
					you want to visualize in the radar plot:
				</h2>
				<!-- CHIPS -->
				<v-data-table
					v-if="participants.length > 15"
					:items="participants"
					:items-per-page="15"
					hide-default-header
					disable-sort
					class="no-hover my-4"
				>
					<template #body="{ items }">
						<tbody>
							<tr
								v-for="(row, rowIndex) in chunk(items, 3)"
								:key="rowIndex"
								active-class="accent--text"
							>
								<td
									v-for="participant in row"
									:key="participant._id"
									class="pa-2"
								>
									<v-chip
										class="chip"
										:class="{ 'accent--text': tab === participant._id }"
										:input-value="tab === participant._id"
										@click="tab = participant._id"
									>
										{{ formatLabel(participant.participant_label) }}
									</v-chip>
								</td>
							</tr>
						</tbody>
					</template>
				</v-data-table>

				<!-- Chips for less than 15 participants -->
				<div v-else class="my-4" :value="tab" column>
					<v-chip
						v-for="participant in participants"
						:key="participant._id"
						class="chip2 mx-1 my-1"
						:class="{ 'accent--text': tab === participant._id }"
						:input-value="tab === participant._id"
						@click="selectParticipant(participant._id)"
					>
						{{ formatLabel(participant.participant_label) }}
					</v-chip>
				</div>

				<!-- Chart or no visualization -->
				<v-tabs-items v-if="tab" v-model="tab">
					<v-tab-item
						v-for="(item, index) in participants"
						:key="index"
						:value="item._id"
						:transition="false"
					>
						<LoaderChartWidgets
							v-if="radarData"
							:key="tab"
							:data="radarData"
							:metrics="metrics"
						/>
						<div v-else class="text--secondary mt-6 mx-10" align="center">
							<v-img :src="illustration" contain max-height="300" />
							<h2>No chart available.</h2>
							<p class="text-h6">
								No participant metrics are available to visualize.
							</p>
						</div>
					</v-tab-item>
				</v-tabs-items>
			</div>
		</div>
		<!-- No participants and metrics available. -->
		<div v-else>
			<div class="mt-8" align="center">
				<NoDataAvailable :item="'participants and metrics'" />
			</div>
		</div>
	</v-container>
</template>

<script>
import { mapGetters } from 'vuex';
import ChallengeParticipantMetricsTable from '~/components/Challenges/ChallengeParticipantMetricsTable';
import LoaderChartWidgets from '~/components/Widgets/LoaderChartWidgets';
import ApiError from '~/components/Molecules/ApiError';
import NoDataAvailable from '~/layouts/noDataAvailable.vue';

const METRIC_ID_KEY = 'level_2:metric_id';

export default {
	name: 'CommunityChallengeParticipantsPage',
	components: {
		ChallengeParticipantMetricsTable,
		LoaderChartWidgets,
		ApiError,
		NoDataAvailable,
	},
	data() {
		return {
			hostName: this.$config.OEB_LEGACY_ANGULAR_URI,
			initialLoading: true,
			tab: null,
			illustration: require('~/static/images/illustrations/empty-state.svg'),
			pagination: {
				page: 1,
				itemsPerPage: 15,
			},
		};
	},
	computed: {
		...mapGetters('challenge', {
			participants: 'participants',
			metrics: 'metrics',
			challenge: 'challenge',
		}),
		...mapGetters('community', {
			currentEvent: 'currentEvent',
			community: 'community',
		}),
		metricsTable() {
			const metricsIdsDict = {};
			// Gather the metrics
			this.participants.forEach((participant) => {
				participant.assessments.forEach((assessment) => {
					if (
						typeof assessment.depends_on.metrics_id !== 'string' &&
						!(assessment.depends_on.metrics_id instanceof String)
					) {
						return;
					}

					// This metric value is unavailable or hidden for some reason
					if (
						!assessment.datalink.inline_data ||
						assessment.datalink.inline_data.hide
					) {
						return;
					}

					// TODO: deal with HUGE metrics series
					// TODO: deal with metrics which are data series

					if (!(assessment.depends_on.metrics_id in metricsIdsDict)) {
						metricsIdsDict[assessment.depends_on.metrics_id] = {
							metric: {},
							participants: {},
						};
					}
					metricsIdsDict[assessment.depends_on.metrics_id].participants[
						participant._id
					] = assessment.datalink.inline_data;
				});
			});
			// And their metadata
			this.metrics.forEach((metric) => {
				if (metric._id in metricsIdsDict) {
					metricsIdsDict[metric._id].metric = metric;
				}
			});
			const sortedMetricsIds = Object.keys(metricsIdsDict).sort();
			const dataMatrix = this.participants.map((participant) => {
				return sortedMetricsIds.map((metricsId) => {
					if (
						!(metricsId in metricsIdsDict) ||
						!(participant._id in metricsIdsDict[metricsId].participants)
					) {
						return null;
					}

					return metricsIdsDict[metricsId].participants[participant._id];
				});
			});
			return {
				participants: this.participants,
				metrics: sortedMetricsIds.map((mI) => metricsIdsDict[mI].metric),
				dataMatrix,
			};
		},
		radarData() {
			const participant = this.participants.find(
				(item) => item._id === this.tab
			);
			if (!participant) return null;

			const assessments = participant.assessments.filter(
				(assessment) =>
					assessment.datalink?.inline_data &&
					!assessment.datalink.inline_data.hide
			);
			if (assessments.length === 0) return null;

			const dates =
				assessments.find((assessment) => assessment.dates?.modification)
					?.dates ?? null;

			return {
				_id: participant._id,
				label: participant.participant_label,
				dates,
				datalink: {
					inline_data: {
						challenge_participants: assessments.map((assessment) => ({
							label:
								assessment._metadata?.[METRIC_ID_KEY] ??
								assessment.depends_on?.metrics_id ??
								'',
							value: assessment.datalink.inline_data.value,
							error: assessment.datalink.inline_data.error,
						})),
						visualization: {
							type: 'radar-plot',
							dates,
						},
					},
				},
			};
		},
		breadcrumbs() {
			// Check if user came from projects page
			const fromProjects = this.$route.query.from === 'projects';
			const projectId = this.$route.params.community;
			const challenge =
				this.challenge?._id === this.$route.params.id ? this.challenge : null;
			const challengeName =
				challenge?.name || challenge?.challenge_label || 'Challenge';
			const community =
				this.community?._id === projectId ? this.community : null;

			if (fromProjects) {
				// Breadcrumbs when coming from projects
				return [
					{
						text: 'Home',
						disabled: false,
						exact: true,
						to: '/',
					},
					{
						text: 'Project Spaces',
						disabled: false,
						exact: true,
						to: '/projects',
					},
					{
						text: community?.acronym || community?.name || projectId,
						disabled: false,
						exact: true,
						to: `/projects/${projectId}`,
					},
					{
						text: challengeName,
						disabled: false,
						exact: true,
						to: `../${this.$route.params.id}?from=projects`,
					},
					{
						text: 'Participants',
						disabled: true,
					},
				];
			} else {
				// Original breadcrumbs when coming from benchmarking
				return [
					{
						text: 'Home',
						disabled: false,
						exact: true,
						to: '/',
					},
					{
						text: 'Benchmarking Communities',
						disabled: false,
						exact: true,
						to: '/benchmarking',
					},
					{
						text:
							(community?.acronym || this.$route.params.community) + ' Events',
						disabled: false,
						exact: true,
						to: '../events',
					},
					{
						text:
							community && this.currentEvent
								? this.currentEvent.name
								: this.$route.params.community + ' Results',
						disabled: false,
						exact: true,
						to: '../?event=' + this.$route.params.id,
					},
					{
						text: challengeName,
						disabled: false,
						exact: true,
						to: '../' + this.$route.params.id,
					},
					{
						text: 'Participants',
						disabled: true,
					},
				];
			}
		},
	},
	watch: {
		breadcrumbs() {
			this.$parent.$emit('emitBreadcrumbs', this.breadcrumbs);
		},
		participants(newParticipants) {
			if (newParticipants.length > 0) {
				this.tab = newParticipants[0]._id;
			} else {
				this.tab = null;
			}
		},
	},
	mounted() {
		this.$parent.$emit('emitBreadcrumbs', this.breadcrumbs);
		if (this.community?._id !== this.$route.params.community) {
			this.$store.dispatch('community/getCommunity', {
				id: this.$route.params.community,
			});
		}
		if (this.$store.state.challenge.challenge._id !== this.$route.params.id) {
			this.$store
				.dispatch('challenge/getChallenge', {
					id: this.$route.params.id,
				})
				.finally(() => {
					this.initialLoading = false;
				});
		} else {
			this.initialLoading = false;
		}

		if (this.participants.length > 0) {
			this.tab = this.participants[0]._id;
		}
	},
	methods: {
		// Format participants label text
		formatLabel(text) {
			if (text.startsWith('Dataset_participant:')) {
				return text.replace('Dataset_participant:', '');
			}
			return text;
		},
		chunk(array, size) {
			const chunkedArr = [];
			for (let i = 0; i < array.length; i += size) {
				chunkedArr.push(array.slice(i, i + size));
			}
			return chunkedArr;
		},
		selectParticipant(id) {
			this.tab = id;
		},
	},
};
</script>

<style scoped>
.container {
	height: calc(100% - 390px);
}

.chip {
	width: 340px !important;
	text-align: center;
	justify-content: center;
}

.chip2 {
	width: 260px !important;
	text-align: center;
	justify-content: center;
}

.no-hover tbody tr:hover {
	background-color: transparent !important;
}
</style>
